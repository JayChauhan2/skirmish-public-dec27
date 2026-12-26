import { localDecision } from "./localDecision";

self.onmessage = async ({ data: { id, state } }) => {
  try {
    const preview = state.mode === "preview";
    const body = await localDecision(preview ? {...state, mode:"turn"} : state);
    if (preview && body) {
      const {action,from,to,amount,at,nextTarget} = body as Record<string, unknown>;
      self.postMessage({id,body:{action,from,to,amount,at,nextTarget}});
    } else self.postMessage({id,body});
  } catch {
    self.postMessage({ id, body: null });
  }
};
