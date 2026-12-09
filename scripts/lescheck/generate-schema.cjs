const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const Ajv2020 = require('ajv/dist/2020').default;
const addFormats = require('ajv-formats').default;
const standalone = require('ajv/dist/standalone').default;
const esbuild = require('esbuild');

async function run() {
  const { standardCommit } = await import('../../assets/lescheck/core.mjs');
  const checkout = process.argv[2];
  assert(checkout, 'Pass a checkout of E-AI-MODEL/EAI-standard');
  assert.equal(execFileSync('git', ['-C', checkout, 'rev-parse', 'HEAD'], {encoding:'utf8'}).trim(), standardCommit, 'Wrong EAI Standard revision');
  const root = path.join(checkout, 'schemas');
  const ajv = new Ajv2020({strict:false, allErrors:true, code:{source:true}});
  addFormats(ajv);
  for (const filename of (await fs.readdir(root)).filter(name => name.endsWith('.schema.json')).sort()) {
    // Read the committed schema bytes, not working copy overrides.
    ajv.addSchema(JSON.parse(execFileSync('git', ['-C', checkout, 'show', standardCommit + ':schemas/' + filename], {encoding:'utf8'})));
  }
  const id = 'https://e-ai-model.github.io/EAI-standard/schemas/case.schema.json';
  await esbuild.build({
    stdin:{contents:standalone(ajv, ajv.getSchema(id)),resolveDir:__dirname,loader:'js'},
    bundle:true,platform:'browser',format:'esm',minify:true,legalComments:'inline',logLevel:'warning',
    banner:{js:'/* Generated EAI Standard case schema ' + standardCommit + '; Apache-2.0 schema, MIT Ajv runtime. See tools/lescheck/README.md. */'},
    outfile:path.resolve(__dirname, '../../assets/lescheck/case-schema.generated.mjs')
  });
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
