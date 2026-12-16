import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const generatedDir = join(packageRoot, 'src', 'generated');
const protoPath = join(packageRoot, 'proto');
const orderProto = join(protoPath, 'order', 'v1', 'order.proto');
const authProto = join(protoPath, 'auth', 'v1', 'auth.proto');
const paymentProto = join(protoPath, 'payment', 'v1', 'payment.proto');

const protocBin = require.resolve('@protobuf-ts/protoc/protoc.js');
const tsProtoPlugin = join(
  packageRoot,
  '..',
  '..',
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'protoc-gen-ts_proto.exe' : 'protoc-gen-ts_proto',
);

if (!existsSync(tsProtoPlugin)) {
  throw new Error(`protoc-gen-ts_proto not found at ${tsProtoPlugin}`);
}

mkdirSync(generatedDir, { recursive: true });

execFileSync(
  process.execPath,
  [
    protocBin,
    `--plugin=protoc-gen-ts_proto=${tsProtoPlugin}`,
    '--ts_proto_out=./src/generated',
    '--ts_proto_opt=nestJs=true,snakeToCamel=true,stringEnums=true,outputServices=grpc-js,outputClientImpl=false,outputEncodeMethods=false,outputJsonMethods=false,useExactTypes=false,esModuleInterop=true',
    `--proto_path=${protoPath}`,
    orderProto,
    authProto,
    paymentProto,
  ],
  {
    cwd: packageRoot,
    stdio: 'inherit',
  },
);
