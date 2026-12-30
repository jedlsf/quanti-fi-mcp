import process from "node:process";

function send(response) {
  process.send(response, () => {
    if (process.connected) process.disconnect();
  });
}

process.on("message", (message) => {
  const formulaId = typeof message === "object" && message !== null
    ? message.formulaId
    : undefined;

  if (formulaId === "TEST.HANG") {
    // Deliberately block the event loop so the parent must enforce termination.
    while (true) {
      // Intentionally empty.
    }
  }

  if (formulaId === "TEST.FAIL") {
    send({ ok: false, code: "DEPENDENCY_ERROR" });
    return;
  }

  if (formulaId === "TEST.MALFORMED") {
    send({
      ok: true,
      result: "untrusted",
      diagnostic: "sensitive worker detail must not escape",
    });
    return;
  }

  if (formulaId === "TEST.LARGE") {
    send({ ok: true, result: "x".repeat(2_048) });
    return;
  }

  send({ ok: true, result: message.inputs });
});
