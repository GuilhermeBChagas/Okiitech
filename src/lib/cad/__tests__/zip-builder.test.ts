import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildZip, crc32 } from '../zip-builder';

function readZip(buf: Buffer): { name: string; data: Buffer; crc: number }[] {
  const eocd = buf.length - 22;
  expect(buf.readUInt32LE(eocd)).toBe(0x06054b50);
  const count = buf.readUInt16LE(eocd + 10);
  let cd = buf.readUInt32LE(eocd + 16);
  const entries: { name: string; data: Buffer; crc: number }[] = [];

  for (let i = 0; i < count; i++) {
    expect(buf.readUInt32LE(cd)).toBe(0x02014b50);
    const crc = buf.readUInt32LE(cd + 16);
    const compSize = buf.readUInt32LE(cd + 20);
    const nameLen = buf.readUInt16LE(cd + 28);
    const extraLen = buf.readUInt16LE(cd + 30);
    const commentLen = buf.readUInt16LE(cd + 32);
    const localOffset = buf.readUInt32LE(cd + 42);
    const name = buf.subarray(cd + 46, cd + 46 + nameLen).toString('utf8');

    expect(buf.readUInt32LE(localOffset)).toBe(0x04034b50);
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const data = inflateRawSync(buf.subarray(dataStart, dataStart + compSize));

    entries.push({ name, data, crc });
    cd += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

describe('ZIP builder (PKZIP 2.0)', () => {
  it('calcula CRC-32 conforme o padrão IEEE', () => {
    expect(crc32(new Uint8Array(Buffer.from('123456789')))).toBe(0xcbf43926);
  });

  it('gera ZIP com assinatura PK, nomes UTF-8 e conteúdo íntegro após descompressão', () => {
    const dxf = 'AC1009\r\n'.repeat(500);
    const resumo = 'RESUMO — Lote ação\r\n';
    const zip = buildZip([
      { name: 'CHAPA_01.dxf', data: new Uint8Array(Buffer.from(dxf, 'utf8')) },
      { name: 'RESUMO_LOTE.txt', data: new Uint8Array(Buffer.from(resumo, 'utf8')) },
    ]);

    expect(zip.subarray(0, 4).toString('hex')).toBe('504b0304');

    const entries = readZip(zip);
    expect(entries.map((e) => e.name)).toEqual(['CHAPA_01.dxf', 'RESUMO_LOTE.txt']);
    expect(entries[0]!.data.toString('utf8')).toBe(dxf);
    expect(entries[1]!.data.toString('utf8')).toBe(resumo);
    for (const entry of entries) {
      expect(crc32(new Uint8Array(entry.data))).toBe(entry.crc);
    }
  });
});
