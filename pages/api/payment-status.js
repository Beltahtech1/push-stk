import { get } from "@vercel/blob";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }
  const id = String(req.query.checkoutRequestId || "");
  if (!/^[A-Za-z0-9_-]{8,120}$/.test(id)) {
    return res.status(400).json({ success: false, message: "Invalid payment reference." });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ success: false, message: "Payment status is temporarily unavailable." });
  }
  try {
    const blob = await get(`payments/${id}.json`, { access: "private", useCache: false });
    if (!blob || blob.statusCode !== 200 || !blob.stream) {
      return res.status(200).json({ success: true, status: "pending" });
    }
    const record = JSON.parse(await new Response(blob.stream).text());
    return res.status(200).json({
      success: true,
      status: record.status,
      receiptNumber: record.receiptNumber || null,
      amount: record.amount ?? null,
      resultDescription: record.resultDescription || ""
    });
  } catch (error) {
    console.error("Payment status lookup failed:", error?.message || "Unknown error");
    return res.status(503).json({ success: false, message: "Could not retrieve payment status." });
  }
}
