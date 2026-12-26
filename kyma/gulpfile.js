import fetch from 'node-fetch';
import { URL } from 'url';
import { lstatSync, readdirSync, readFile, mkdirSync, writeFileSync } from 'fs';
import { rm } from 'fs/promises';
import { setTimeout } from 'timers/promises';
import { dump, load } from 'js-yaml';

import { dest, src, task } from 'gulp';
import { obj as _obj } from 'through2';
import concat from 'gulp-concat';

const mapValues = (obj, fn) =>
  Object.fromEntries(
    Object.entries(obj).map(([key, value]) => [key, fn(value)]),
  );

const isUrl = str => {
  try {
    return !!new URL(str);
  } catch {
    return false;
  }
};

const cleanGeneratedDirectory = directory => {
  const env = process.env.ENV;
  // ENV must be one path segment so recursive deletion cannot escape temp/.
  if (
    !env ||
    env === '.' ||
    env === '..' ||
    env.includes('/') ||
    env.includes('\\')
  ) {
    throw Error(`Refusing to clean outside temp: invalid ENV "${env ?? ''}"`);
  }

  return rm(`temp/${env}/${directory}`, { recursive: true, force: true });
};

const loadExtensions = _obj(async function(extensionsFile, _, cb) {
  const list = JSON.parse(extensionsFile.contents.toString());

  const readLocalFile = filePath =>
    new Promise((resolve, reject) =>
      readFile(filePath, (err, data) => {
        if (err) {
          reject(err);
        } else {
          resolve({
            contents: data.toString(),
            name: filePath.substr(filePath.lastIndexOf('/') + 1),
          });
        }
      }),
    );

  const readExternalFile = async (fileAddress, retries = 7, delay = 1000) => {
    try {
      const res = await fetch(fileAddress);
      if (!res.ok) throw Error(`${fileAddress} returned ${res.status}`);
      return {
        contents: await res.text(),
        name: fileAddress.substr(fileAddress.lastIndexOf('/') + 1),
      };
    } catch (e) {
      if (!retries) throw e;
      console.warn(`${e.message}, retrying in ${delay / 1000}s`);
      await setTimeout(delay);
      return readExternalFile(fileAddress, retries - 1, delay * 2);
    }
  };

  const requests = list.map(({ source }) => {
    if (isUrl(source)) {
      return readExternalFile(source);
    } else {
      if (lstatSync(source).isDirectory()) {
        return readdirSync(source)
          .map(name => readLocalFile(source + '/' + name));
      } else {
        return readLocalFile(source);
      }
    }
  });

  const results = await Promise.all(requests.flat());

  results.forEach(({ contents, name }) => {
    const file = extensionsFile.clone();
    file.contents = Buffer.from(contents);
    file.path = name;
    this.push(file);
  });
  cb();
});

const loadPreparedExtensions = _obj((file, _, cb) => {
  console.log('Loading:', file.history);
  const convertYamlToObject = yamlString => {
    return load(yamlString, { json: true });
  };

  const checkExtensionVersion = metadata => {
    const SUPPORTED_VERSIONS = ['0.4', '0.5'];

    const version = metadata.labels?.['busola.io/extension-version'];
    if (!SUPPORTED_VERSIONS.includes(version)) {
      throw Error(
        `Unsupported version "${version}" for ${metadata.name} extension.`,
      );
    }
  };

  const { data, metadata } = load(file.contents.toString());

  checkExtensionVersion(metadata);

  file.contents = Buffer.from(
    dump(mapValues(data, convertYamlToObject)),
  );
  cb(null, file);
});

task('clean-extensions', () => cleanGeneratedDirectory('extensions-local'));

task('get-extensions', () => {
  return src(`environments/${process.env.ENV}/extensions.json`)
    .pipe(loadExtensions)
    .pipe(dest(`temp/${process.env.ENV}/extensions-local/-/-`)); // gulp strips the 2 last path components?
});

task('pack-extensions', () => {
  const env = process.env.ENV;
  const outDir = `build/${env}/extensions`;
  mkdirSync(outDir, { recursive: true });
  writeFileSync(`${outDir}/extensions.yaml`, '[]');
  return src(`temp/${env}/extensions-local/**/*.yaml`, { allowEmpty: true })
    .pipe(loadPreparedExtensions)
    .pipe(
      concat('extensions.yaml', {
        newLine: '---\n',
      }),
    )
    .pipe(dest(outDir));
});

task('clean-statics', () => cleanGeneratedDirectory('statics-local'));

task('get-statics', () => {
  const env = process.env.ENV;
  mkdirSync(`temp/${env}/statics-local`, { recursive: true });
  return src(`environments/${env}/statics.json`)
    .pipe(loadExtensions)
    .pipe(dest(`temp/${env}/statics-local/-/-`)); // gulp strips the 2 last path components?
});

task('pack-statics', () => {
  const env = process.env.ENV;
  const outDir = `build/${env}/extensions`;
  mkdirSync(outDir, { recursive: true });
  writeFileSync(`${outDir}/statics.yaml`, '[]');
  return src(`temp/${env}/statics-local/**/*.yaml`, { allowEmpty: true })
    .pipe(loadPreparedExtensions)
    .pipe(
      concat('statics.yaml', {
        newLine: '---\n',
      }),
    )
    .pipe(dest(outDir));
});

task('clean-wizards', () => cleanGeneratedDirectory('wizards-local'));

task('get-wizards', () => {
  return src(`environments/${process.env.ENV}/wizards.json`)
    .pipe(loadExtensions)
    .pipe(dest(`temp/${process.env.ENV}/wizards-local/-/-`)); // gulp strips the 2 last path components?
});

task('pack-wizards', () => {
  const env = process.env.ENV;
  const outDir = `build/${env}/extensions`;
  mkdirSync(outDir, { recursive: true });
  writeFileSync(`${outDir}/wizards.yaml`, '[]');
  return src(`temp/${env}/wizards-local/**/*.yaml`, { allowEmpty: true })
    .pipe(loadPreparedExtensions)
    .pipe(
      concat('wizards.yaml', {
        newLine: '---\n',
      }),
    )
    .pipe(dest(outDir));
});
