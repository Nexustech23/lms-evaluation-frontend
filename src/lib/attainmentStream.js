// Incremental SSE parsing: handles split UTF-8, split delimiters and proxy heartbeats.
export async function readAttainmentStream(response, onEvent, signal) {
  if (!response.ok || !response.body) throw new Error(response.status === 403 ? "college" : "request");
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let buffer = "", completed = false;
  const dispatch = block => {
    let type = "message";
    const data = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) type = line.slice(6).trim();
      if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
    }
    if (!data.length) return;
    if (type === "error") throw new Error("request");
    if (type === "complete") completed = true;
    onEvent(type, JSON.parse(data.join("\n")));
  };
  try {
    while (!signal?.aborted) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let match;
      while ((match = /\r?\n\r?\n/.exec(buffer))) {
        dispatch(buffer.slice(0, match.index));
        buffer = buffer.slice(match.index + match[0].length);
      }
      if (done) break;
    }
    if (!completed && !signal?.aborted) throw new Error("incomplete");
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}
