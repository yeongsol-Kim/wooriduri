#!/usr/bin/env node
// API 계약 비교 (ADR-0005)
//
// 사용법: node compare-api-contract.mjs <계약.json> <서버.json>
//   두 파일 모두 $ref를 풀어 둔(dereferenced) OpenAPI JSON이어야 한다.
//   계약: openapi.yaml을 Redocly로 풀어 둔 것, 서버: 실행 중인 서버의 /v3/api-docs
//
// 규칙
// - 서버에 있는 API는 계약과 같아야 한다 (파라미터, 요청 본문, 응답 상태 코드와 본문 스키마)
// - 계약에 없는 API가 서버에 있으면 실패한다
// - 계약에는 있지만 서버에 아직 없는 API는 목록만 보여 주고 막지 않는다 (MVP를 차례로 만드는 중이므로)
// - 설명, 예시, 제목, 태그, operationId 같은 문서용 값은 비교하지 않는다
// - 인증(security)은 비교하지 않는다. 권한은 테스트로 확인한다 (계정 AC-22)

import fs from 'node:fs';

const [contractPath, serverPath] = process.argv.slice(2);
if (!contractPath || !serverPath) {
  console.error('사용법: node compare-api-contract.mjs <계약.json> <서버.json>');
  process.exit(2);
}

const contract = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
const server = JSON.parse(fs.readFileSync(serverPath, 'utf8'));

const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace'];

// 스키마에서 계약에 해당하는 값만 남긴다. OpenAPI 3.0의 nullable과 3.1의 type 배열을 같은 모양으로 맞춘다.
const KEPT_SCHEMA_KEYS = [
  'format',
  'pattern',
  'minLength',
  'maxLength',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'minItems',
  'maxItems',
  'uniqueItems',
  'const',
];

function normalizeSchema(schema, seen = new Set()) {
  if (schema === undefined || schema === null) return undefined;
  if (typeof schema !== 'object') return schema;
  if (seen.has(schema)) return { circular: true };
  seen = new Set(seen).add(schema);

  const out = {};
  if (schema.$ref) out.ref = schema.$ref.split('/').pop();

  const types = new Set(Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : []);
  if (schema.nullable === true) types.add('null');
  if (types.size > 0) out.type = [...types].sort();

  for (const key of KEPT_SCHEMA_KEYS) {
    if (schema[key] !== undefined) out[key] = schema[key];
  }
  if (Array.isArray(schema.enum)) out.enum = schema.enum.filter((v) => v !== null).map(String).sort();

  if (schema.properties) {
    out.properties = {};
    for (const name of Object.keys(schema.properties).sort()) {
      out.properties[name] = normalizeSchema(schema.properties[name], seen);
    }
  }
  if (Array.isArray(schema.required) && schema.required.length > 0) out.required = [...schema.required].sort();
  if (schema.items) out.items = normalizeSchema(schema.items, seen);
  if (schema.additionalProperties !== undefined) {
    out.additionalProperties =
      typeof schema.additionalProperties === 'object'
        ? normalizeSchema(schema.additionalProperties, seen)
        : schema.additionalProperties;
  }
  for (const key of ['allOf', 'oneOf', 'anyOf']) {
    if (Array.isArray(schema[key])) out[key] = schema[key].map((s) => normalizeSchema(s, seen));
  }
  return out;
}

function normalizeContent(content) {
  if (!content) return undefined;
  const out = {};
  for (const mediaType of Object.keys(content).sort()) {
    out[mediaType] = normalizeSchema(content[mediaType]?.schema) ?? {};
  }
  return out;
}

function normalizeOperation(pathItem, operation) {
  const params = {};
  for (const p of [...(pathItem.parameters ?? []), ...(operation.parameters ?? [])]) {
    params[`${p.in}:${p.name}`] = {
      required: p.in === 'path' ? true : p.required === true,
      schema: normalizeSchema(p.schema),
    };
  }
  const parameters = {};
  for (const key of Object.keys(params).sort()) parameters[key] = params[key];

  const requestBody = operation.requestBody
    ? { required: operation.requestBody.required === true, content: normalizeContent(operation.requestBody.content) }
    : undefined;

  const responses = {};
  for (const status of Object.keys(operation.responses ?? {}).sort()) {
    responses[status] = { content: normalizeContent(operation.responses[status]?.content) ?? {} };
  }

  return { parameters, requestBody, responses };
}

// 경로 변수 이름이 달라도 같은 API로 맞춘다. 이름 차이는 파라미터 비교에서 드러난다.
const pathKey = (p) => p.replace(/\{[^}]+\}/g, '{}');

function collectOperations(spec) {
  const ops = new Map();
  for (const [path, pathItem] of Object.entries(spec.paths ?? {})) {
    for (const method of METHODS) {
      if (!pathItem[method]) continue;
      ops.set(`${method.toUpperCase()} ${pathKey(path)}`, {
        label: `${method.toUpperCase()} ${path}`,
        normalized: normalizeOperation(pathItem, pathItem[method]),
      });
    }
  }
  return ops;
}

// 두 값의 차이를 "위치: 계약 값 / 서버 값" 목록으로 만든다
function diff(a, b, where = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (isObj(a) && isObj(b)) {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
    return keys.flatMap((k) => diff(a[k], b[k], where ? `${where}.${k}` : k));
  }
  // allOf 같은 스키마 배열은 칸마다 들어가서 바뀐 곳만 보여 준다
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.some(isObj)) {
    return a.flatMap((v, i) => diff(v, b[i], `${where}[${i}]`));
  }
  const show = (v) => (v === undefined ? '(없음)' : JSON.stringify(v));
  return [`${where || '(전체)'}: 계약 ${show(a)} / 서버 ${show(b)}`];
}

const contractOps = collectOperations(contract);
const serverOps = collectOperations(server);

const extra = [];
const mismatched = [];
let matched = 0;
for (const [key, op] of serverOps) {
  const expected = contractOps.get(key);
  if (!expected) {
    extra.push(op.label);
    continue;
  }
  const differences = diff(expected.normalized, op.normalized);
  if (differences.length > 0) mismatched.push({ label: expected.label, differences });
  else matched += 1;
}
const notImplemented = [...contractOps.entries()].filter(([key]) => !serverOps.has(key)).map(([, op]) => op.label);

console.log(`계약의 API ${contractOps.size}개 / 서버의 API ${serverOps.size}개`);
console.log(`- 계약과 같음: ${matched}개`);
console.log(`- 계약과 다름: ${mismatched.length}개`);
console.log(`- 계약에 없는데 서버에 있음: ${extra.length}개`);
console.log(`- 아직 구현하지 않음(막지 않음): ${notImplemented.length}개`);

if (notImplemented.length > 0) {
  console.log('\n[아직 구현하지 않은 API]');
  for (const label of notImplemented) console.log(`  ${label}`);
}
if (extra.length > 0) {
  console.log('\n[계약에 없는데 서버에 있는 API] openapi.yaml을 먼저 고치세요 (CLAUDE.md 6장)');
  for (const label of extra) console.log(`  ${label}`);
}
if (mismatched.length > 0) {
  console.log('\n[계약과 다른 API]');
  for (const { label, differences } of mismatched) {
    console.log(`  ${label}`);
    for (const d of differences) console.log(`    - ${d}`);
  }
}

if (extra.length > 0 || mismatched.length > 0) {
  console.log('\n실패: 서버가 계약(openapi.yaml)과 다릅니다.');
  process.exit(1);
}
console.log('\n통과: 서버에 있는 API는 모두 계약과 같습니다.');
