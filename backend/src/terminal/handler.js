import { WebSocketServer } from 'ws';
import parseProtocolHeaders from './protocolHeaderParser.js';
import { pinoWebSocketLogger } from '../../logging/index.js';
import { InvalidInputError } from '../errors/errors.js';
import { WebSocketConnection } from './connection.js';
import { resolveOrBlockPrivateIpAddress } from '../../utils/network-utils.js';
import config from '../config/config.js';

function buildRemoteURL(url, remoteURL) {
  const remoteServerAddress = remoteURL.replace('https://', '');
  const path = url.pathname.slice(webSocketPath.length); //remove /backend/ws
  return `wss://${remoteServerAddress}/${path}${url.search}`;
}

//this const is only for URL constructor as it requires it
const baseURLStub = 'https://localhost';

const webSocketPath = '/backend/ws/';

const handleUpgrade = (webSocketServer) => {
  return async function (req, socket, head) {
    const logger = pinoWebSocketLogger(req);
    logger.info('Upgrade Triggered');

    const { pathname } = new URL(req.url, baseURLStub);
    if (!pathname.startsWith(webSocketPath)) {
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n', () => socket.destroy());
      return;
    }

    let parsedHeaders = {};
    try {
      parsedHeaders = parseProtocolHeaders(
        req.headers['sec-websocket-protocol'],
      );
    } catch (e) {
      if (e instanceof InvalidInputError) {
        socket.end('HTTP/1.1 400 Bad Request\r\n\r\n', () => socket.destroy());
      } else {
        socket.end('HTTP/1.1 500 Internal Server Error\r\n\r\n', () =>
          socket.destroy(),
        );
        logger.error({ err: e }, 'Error during parsing headers');
      }
      return;
    }

    const targetURL = URL.parse(parsedHeaders?.clusterURL || '');
    if (
      !targetURL ||
      (targetURL.protocol !== 'https:' && targetURL.protocol !== 'http:')
    ) {
      socket.end(
        'HTTP/1.1 400 Invalid or untrusted link provided.\r\n\r\n',
        () => socket.destroy(),
      );
      return;
    }
    const allowPrivateIps =
      config.features?.ALLOW_PRIVATE_IPS?.isEnabled ?? false;

    const hostname = targetURL.hostname;
    // remove [,] in ipv6 URL format: https://datatracker.ietf.org/doc/html/rfc2732#section-2
    const host =
      hostname.startsWith('[') && hostname.endsWith(']')
        ? hostname.slice(1, -1)
        : hostname;

    let allowed = true;
    if (!allowPrivateIps) {
      await resolveOrBlockPrivateIpAddress(host, {}, (err, _) => {
        if (err) {
          allowed = false;
          socket.end(
            'HTTP/1.1 400 Invalid or untrusted link provided.\r\n\r\n',
            () => socket.destroy(),
          );
        }
      });
    }

    if (!allowed) {
      return;
    }

    req.logger = logger;
    req.authHeaders = parsedHeaders;
    webSocketServer.handleUpgrade(req, socket, head, function done(ws) {
      webSocketServer.emit('connection', ws, req);
    });
  };
};

/**
 * This is websocket endpoint
 * The validation is done on HTTP Upgrade request
 * https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Upgrade
 *
 * To connect to any k8s cluster the client must provide
 * - ClusterURL
 * - Cluster CA CERT
 * - Bearer Token or client key,client cert
 * Those values has to be sent in header `protocol`, because the WebBrowser API is very minimal and it's the simpliest way to pass data
 * All those values has to be encoded in BASE64URL (not BASE64, because Web Browser WebSocket API cannot handle '=' sings)
 * The header structure should looks like that:
 * sec-websocket-protocol: v4.channel.k8s.io, base64.header.[what].value.[base64url encoded value]
 * All certs should be encoded by base64 which is already in kubeconfig file and base64URL.
 * TODO: we can consider to decode base64 and encode in base64URL on frontend side
 */
export default function registerWebSocket(server) {
  const webSocketServer = new WebSocketServer({ noServer: true });
  server.on('upgrade', handleUpgrade(webSocketServer));

  webSocketServer.on('connection', (frontWS, req) => {
    let connection = null;
    req.logger.info('Starting WebSocket connection proxy');
    try {
      const url = new URL(req.url, 'wss://' + req.socket.remoteAddress);
      const remoteURL = buildRemoteURL(url, req.authHeaders.clusterURL);
      req.logger.info('Connecting to:' + remoteURL);

      connection = new WebSocketConnection(
        remoteURL,
        frontWS,
        req.authHeaders,
        req.logger,
      );

      connection.connect();
    } catch (e) {
      req.logger.error({ err: e }, 'Error during WebSocket proxy connections');
      connection?.close('Internal Server Error');
    }
  });
}
