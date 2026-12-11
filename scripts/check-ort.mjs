// Fails the build if the onnxruntime-web files bundled by the app don't match the version
// that @huggingface/transformers expects (a mismatch breaks photo recognition at runtime).
import { readFileSync } from 'node:fs';
const want = JSON.parse(readFileSync('node_modules/@huggingface/transformers/package.json', 'utf8')).dependencies['onnxruntime-web'];
const have = JSON.parse(readFileSync('node_modules/onnxruntime-web/package.json', 'utf8')).version;
if (want !== have) {
  console.error(`onnxruntime-web ${have} does not match the ${want} required by @huggingface/transformers`);
  process.exit(1);
}
console.log(`onnxruntime-web ${have} OK`);
