// Sends JSON to one of our API routes. On any error it throws a message in
// Croatian that can be shown to the user.
export async function sendJson(url: string, method: "POST" | "DELETE", body?: object) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  }).catch(() => {
    throw new Error("Nema veze s internetom. Pokušaj ponovno.");
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Greška. Pokušaj ponovno.");
  return data;
}
