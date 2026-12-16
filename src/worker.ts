import { decide } from "./bot";
self.onmessage = ({ data: { id, version, view } }) =>
  self.postMessage({ id, version, a: decide(view).a });
