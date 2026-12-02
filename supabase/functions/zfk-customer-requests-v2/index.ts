
const machineMinimums: Record<string, number> = {
  "Lavazza LB 1300 Classy Soul": 200,
  "Lavazza LB 1300C Soul": 200,
  "Lavazza LB2600": 400,
  "Lavazza LB 2600 Magystra": 400,
};

function reply(body: Record<string, unknown>, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function secureEqual(a: string, b: string) {
  const encoder = new TextEncoder();
  const x = new Uint8Array(
    await crypto.subtle.digest("SHA-256", encoder.encode(a))
  );
  const y = new Uint8Array(
    await crypto.subtle.digest("SHA-256", encoder.encode(b))
  );
  let difference = 0;
  for (let i = 0; i < x.length; i++) {
    difference |= x[i] ^ y[i];
  }
  return difference === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return reply({ success: false }, 405);
  }

  try {
    const expected = Deno.env.get("ZFK_INTERNAL_API_KEY");
    const received = req.headers.get("x-zfk-internal-key");

    if (!expected || !received ||
        !(await secureEqual(expected, received))) {
      return reply({ success: false }, 403);
    }

    const raw = await req.text();

    if (raw.length > 20000) {
      return reply({ success: false }, 413);
    }

    const p = JSON.parse(raw);

    if (!p || typeof p !== "object" || Array.isArray(p)) {
      return reply({ success: false }, 400);
    }

    const str = (v: unknown) =>
      typeof v === "string" ? v.trim() : "";

    const submissionId = str(p.submission_id).toLowerCase();

    if (p.submission_id !== undefined &&
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(submissionId)) {
      return reply({
        success: false,
        message: "Invalid submission ID",
      }, 400);
    }

    const type = str(p.request_type);
    const topic = str(p.request_topic);
    const name = str(p.name);
    const email = str(p.email).toLowerCase();
    const machine = str(p.machine);
    const note = str(p.note).slice(0, 5000);

    const quantity =
      p.quantity === null ||
      p.quantity === undefined ||
      p.quantity === ""
        ? null
        : Number(p.quantity);

    const capsules = Array.isArray(p.capsule_selection)
      ? p.capsule_selection
          .filter((v: unknown) =>
            typeof v === "string" && v.trim())
          .map((v: string) => v.trim().slice(0, 100))
      : [];

    const existing = type === "existing";

    const appliance = existing ||
      topic === "Želim aparat uz mjesečnu kupnju kapsula";

    const capsuleOrder = !existing &&
      topic === "Želim naručiti kapsule";

    const general = !existing &&
      topic === "Imam pitanje o ponudi";

    if (!["new", "existing"].includes(type) ||
        !name || name.length > 250 ||
        email.length > 320 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        p.honeypot === true) {
      return reply({ success: false }, 400);
    }

    if (!appliance && !capsuleOrder && !general) {
      return reply({ success: false }, 400);
    }

    if (capsules.length > 30 ||
        ((appliance || capsuleOrder) &&
         capsules.length === 0)) {
      return reply({ success: false }, 400);
    }

    const validQuantity = (minimum: number) =>
      quantity !== null &&
      Number.isInteger(quantity) &&
      quantity >= minimum &&
      quantity <= 2000 &&
      quantity % 100 === 0;

    if (appliance) {
      if (!Object.hasOwn(machineMinimums, machine)) {
        return reply({ success: false }, 400);
      }

      if (!(existing && quantity === null) &&
          !validQuantity(machineMinimums[machine])) {
        return reply({ success: false }, 400);
      }
    }

    if (capsuleOrder && !validQuantity(100)) {
      return reply({ success: false }, 400);
    }

    if (general && quantity !== 0) {
      return reply({ success: false }, 400);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!url || !serviceKey) {
      return reply({ success: false }, 503);
    }

    const headers = {
      "apikey": serviceKey,
      "Authorization": `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    };

    const tableUrl = `${url}/rest/v1/customer_requests`;

    const record = {
      ...(submissionId
        ? { submission_id: submissionId }
        : {}),
      customer_name: name,
      customer_email: email,
      requested_machine: machine,
      requested_monthly_capsules: quantity,
      capsule_selection: capsules,
      customer_note:
        `Vrsta zahtjeva: ${
          existing ? "postojeći korisnik" : "novi korisnik"
        }\n${existing ? "" : `Vrsta upita: ${topic}\n`}${note}`.trim(),
      request_status: "pending",
    };

    const insertUrl = submissionId
      ? `${tableUrl}?on_conflict=submission_id&select=id`
      : `${tableUrl}?select=id`;

    const response = await fetch(insertUrl, {
      method: "POST",
      headers: {
        ...headers,
        "Prefer": submissionId
          ? "resolution=ignore-duplicates,return=representation"
          : "return=representation",
      },
      body: JSON.stringify(record),
    });

    if (!response.ok) {
      console.error("Database insert failed", response.status);
      return reply({ success: false }, 502);
    }

    const rows = await response.json();

    if (Array.isArray(rows) && rows[0]?.id) {
      return reply({
        success: true,
        request_id: rows[0].id,
        duplicate: false,
      }, 201);
    }

    if (submissionId) {
      const lookupUrl =
        `${tableUrl}?submission_id=eq.${submissionId}&select=id&limit=1`;

      const lookup = await fetch(lookupUrl, {
        method: "GET",
        headers,
      });

      if (!lookup.ok) {
        return reply({ success: false }, 502);
      }

      const existingRows = await lookup.json();

      if (Array.isArray(existingRows) && existingRows[0]?.id) {
        return reply({
          success: true,
          request_id: existingRows[0].id,
          duplicate: true,
        }, 200);
      }
    }

    return reply({ success: false }, 502);

  } catch {
    return reply({ success: false }, 500);
  }
});
