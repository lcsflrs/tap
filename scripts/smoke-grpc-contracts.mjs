/**
 * Smoke test for @tap/contracts gRPC wiring (US-08).
 * Requires order (:50052) and api-gateway (:4001) running.
 */
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');

const { resolveOrderProtoPath } = require(
  join(repoRoot, 'repos/contracts/dist/proto-path.js'),
);

const API_URL = process.env.API_GATEWAY_URL ?? 'http://localhost:4001/graphql';
const ORDER_GRPC_URL = process.env.ORDER_GRPC_URL ?? 'localhost:50052';

const CREATE_ORDER_MUTATION = `
  mutation CreateOrder($input: CreateOrderInput!) {
    createOrder(input: $input) {
      id
      status
      totalInCents
      correlationId
    }
  }
`;

const ORDER_BY_ID_QUERY = `
  query OrderById($id: String!) {
    orderById(id: $id) {
      id
      status
      totalInCents
      installments
    }
  }
`;

const EVENT_TIMELINE_QUERY = `
  query EventTimeline($correlationId: String!) {
    eventTimeline(correlationId: $correlationId) {
      eventId
      eventType
      correlationId
    }
  }
`;

function loadOrderClient() {
  const protoPath = resolveOrderProtoPath();
  const packageDefinition = protoLoader.loadSync(protoPath, {
    keepCase: false,
    enums: String,
  });
  const proto = grpc.loadPackageDefinition(packageDefinition);
  const OrderService = proto.tap.order.v1.OrderService;
  return new OrderService(ORDER_GRPC_URL, grpc.credentials.createInsecure());
}

function grpcCreateOrder(client) {
  return new Promise((resolve, reject) => {
    client.createOrder(
      {
        customerId: 1,
        shopId: 1,
        installments: 1,
        items: [
          {
            quantity: 1,
            productPriceInCents: 1000,
            shopProduct: {
              id: 'prod-smoke-1',
              name: 'Smoke Product',
              shopId: 1,
              priceInCents: 1000,
            },
          },
        ],
      },
      (err, response) => {
        if (err) reject(err);
        else resolve(response);
      },
    );
  });
}

async function graphqlRequest(query, variables) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();
  if (body.errors?.length) {
    throw new Error(body.errors.map((e) => e.message).join('; '));
  }
  return body.data;
}

async function main() {
  console.log('==> proto-path:', resolveOrderProtoPath());

  const client = loadOrderClient();
  const grpcResponse = await grpcCreateOrder(client);
  console.log('==> gRPC createOrder OK:', {
    id: grpcResponse.id,
    status: grpcResponse.status,
    totalInCents: grpcResponse.totalInCents,
    correlationId: grpcResponse.correlationId,
  });

  if (!grpcResponse.totalInCents || !grpcResponse.correlationId) {
    throw new Error('camelCase fields missing on gRPC response');
  }

  const input = {
    customerId: 1,
    shopId: 1,
    installments: 1,
    items: [
      {
        quantity: 1,
        productPriceInCents: 1500,
        shopProduct: {
          id: 'prod-smoke-2',
          name: 'Smoke Product BFF',
          shopId: 1,
          priceInCents: 1500,
        },
      },
    ],
  };

  const created = await graphqlRequest(CREATE_ORDER_MUTATION, { input });
  console.log('==> GraphQL createOrder OK:', created.createOrder);

  const order = await graphqlRequest(ORDER_BY_ID_QUERY, {
    id: created.createOrder.id,
  });
  console.log('==> GraphQL orderById OK:', order.orderById);

  const timeline = await graphqlRequest(EVENT_TIMELINE_QUERY, {
    correlationId: created.createOrder.correlationId,
  });
  console.log(
    '==> GraphQL eventTimeline OK:',
    timeline.eventTimeline.length,
    'entries',
  );

  console.log('\n✓ smoke-grpc-contracts passed');
}

main().catch((err) => {
  console.error('✗ smoke-grpc-contracts failed:', err.message ?? err);
  process.exit(1);
});
