/**
 * Batch conversion worker. Protocol (one request in flight at a time, see convert-job.ts):
 *   in:  ConvertRequest  { id, text, filename, target, offsetMs, bom, lineEnding }
 *   out: ConvertSuccess  { id, ok: true, output: Uint8Array (transferred), filename, source, cues, clamped, loss[], warnings }
 *      | ConvertFailure  { id, ok: false, filename, error: { code, message, params? } }
 */
import { runConvert, type ConvertRequest } from '../client/tools/repair/convert-job';

self.addEventListener('message', (event: MessageEvent<ConvertRequest>) => {
  const response = runConvert(event.data);
  if (response.ok) self.postMessage(response, { transfer: [response.output.buffer as ArrayBuffer] });
  else self.postMessage(response);
});
