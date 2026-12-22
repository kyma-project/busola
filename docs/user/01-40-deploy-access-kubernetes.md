# Deploying and Accessing Busola in a Kubernetes Cluster

## Architecture

![Busola Kubernetes architecture](assets/busola_kubernetes_3.svg)

To expose Busola, you can use [APIRule](https://github.com/kyma-project/busola/tree/main/resources/istio), [Ingress](https://github.com/kyma-project/busola/tree/main/resources/ingress), or create your own exposing mechanism.
For more details about environment configuration, see [Environment-Specific Settings](../user/technical-reference/configuration.md#environment-specific-settings).

### Per-IP Rate Limiting

For self-hosted deployments, there is no edge-level protection (such as Cloud Armor) in front of Busola. The shipped Ingress configuration includes per-IP rate limiting as a default security measure, but you can configure a different approach or skip it entirely.

#### ingress-nginx (default)

The shipped `resources/ingress/ingress.yaml` includes per-IP rate-limit annotations for `ingress-nginx`: 50 RPS sustained (~250 burst) and 50 concurrent connections per source IP. These defaults protect the instance out of the box. To tune them, edit the values directly in `resources/ingress/ingress.yaml`.

If `ingress-nginx` is installed in your cluster but is not the default IngressClass, the annotations will have no effect. In that case, add `ingressClassName: nginx` to the Ingress manifest so the controller picks them up.

#### Other Ingress Controllers (Traefik, HAProxy, etc.)

The nginx-specific annotations are silently ignored by other controllers. If you use a different ingress controller, configure equivalent per-IP rate limits at your own edge.

#### APIRule (Istio) Deployments

Per-IP rate limiting is not configured by default for APIRule-based deployments. APIRule v2alpha1 has no native rate-limit field. To add per-IP throttling, configure an [`EnvoyFilter`](https://istio.io/latest/docs/reference/config/networking/envoy-filter/) at your Istio gateway, or rely on an upstream web application firewall (WAF).

## Deploying Busola in a Kubernetes Cluster

Follow these steps to deploy Busola in a Kubernetes cluster:

1. Set the **NAMESPACE** shell environment variable and create your namespace:

   ```bash
   export NAMESPACE={YOUR_NAMESPACE_NAME}
   kubectl create namespace ${NAMESPACE}
   ```

2. Choose one of the following installation options that suit your case.

<!-- tabs:start -->

#### **Install Busola from a release**

3. Go to the [Busola release page](https://github.com/kyma-project/busola/releases) and choose one of the available versions.

4. Set the **VERSION** environment variable:

   ```bash
   export VERSION={YOUR_BUSOLA_VERSION}
   ```

5. Run the following command to install Busola from the release you've chosen:

   ```bash
   kubectl apply --namespace "${NAMESPACE}" -f "https://github.com/kyma-project/busola/releases/download/${VERSION}/busola.yaml"
   ```

#### **Install Busola from the main branch**

3. Clone the [Busola repository](https://github.com/kyma-project/busola).
4. Go to the folder where you downloaded it and run:

   ```bash
   (cd resources && kustomize build base/ | kubectl apply --namespace "${NAMESPACE}" -f- )
   ```

#### **Install Busola with a specific landscape configuration**

3. Clone the [Busola repository](https://github.com/kyma-project/busola).

4. Set the **ENVIRONMENT** environment variable:

   ```bash
   export ENVIRONMENT={YOUR_LANDSCAPE}
   ```

5. Run the following command from the Busola root folder:

   ```bash
   (cd resources && kustomize build environments/${ENVIRONMENT} | kubectl apply --namespace "${NAMESPACE}" -f- )
   ```

#### **Install Busola from a pull request**

3. Clone the [Busola repository](https://github.com/kyma-project/busola).

4. Set your PR number as an environment variable:

   ```bash
   export PR_NUMBER={PR_NUMBER}
   ```

5. Run the following commands from the Busola root folder:

   ```bash
   (cd resources/base && kustomize edit set image busola="ghcr.io/kyma-project/busola/busola:PR-${PR_NUMBER}" && cd ../ && kustomize build base/ | kubectl apply --namespace "${NAMESPACE}" -f- )
   kubectl patch deployment busola --namespace "${NAMESPACE}" -p '{"spec":{"template":{"spec":{"containers":[{"name":"busola","imagePullPolicy":"Always"}]}}}}'
   ```

> [!NOTE]
> New commits in your PR don't update the image in your cluster automatically. When the **PR image / busola** check on the pull request has passed, go to your namespace, and in **Deployments**, select the restart button next to the **busola** deployment. Because the second command sets the image pull policy to `Always`, the restart pulls the latest image. PR images are published only for PRs from authors with write access to the repository, and are deleted after 7 days.

<!-- tabs:end -->

## Accessing Busola Installed in a Kubernetes Cluster

You can access Busola using the `kubectl port forward` command or your Kubernetes cluster with Istio installed.

### kubectl

Run the following command:

```bash
kubectl port-forward --namespace "${NAMESPACE}" services/busola 3001:3001
```

### Kubernetes Cluster with Istio Installed

#### Prerequisites

- Sidecar Proxy injection for your namespace enabled; see [Enable Istio Sidecar Proxy Injection](https://kyma-project.io/#/istio/user/tutorials/01-40-enable-sidecar-injection?id=enable-istio-sidecar-proxy-injection).
- The API Gateway and Istio modules installed, see [Quick Install](https://kyma-project.io/02-get-started/01-quick-install.html)

#### Procedure

Follow these steps to access your Busola page:

1. To install the Istio required resources, run the following command from the Busola root folder:

   ```bash
   (cd resources && kubectl apply --namespace "${NAMESPACE}" -k istio)
   ```

2. To get the Busola address, run:

   ```bash
   kubectl get --namespace "${NAMESPACE}" virtualservices.networking.istio.io
   ```

> [!NOTE]
> The VirtualService creation takes a few minutes.

Under `HOSTS`, you should see an address that you can use to access the Busola page.

## Logging into Busola

After accessing Busola using one of the methods above, you need to provide your kubeconfig to connect to it.

### Providing Kubeconfig

1. Open your web browser and navigate to one of the following:
   - `http://localhost:3001`, if using kubectl port-forward
   - The address from the Istio VirtualService

2. On the Busola login page, choose **Connect** to provide cluster connection details.
3. Provide your kubeconfig, either by uploading the kubeconfig file or by pasting the kubeconfig content in the text area, and select **Next Step**.
4. Choose your preferred storage configuration, and select **Next Step**.
5. Choose **Connect Cluster** to establish connection to your cluster.

After successful login, you should see the Busola dashboard with your cluster resources.
