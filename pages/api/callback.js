import { put } from "@vercel/blob";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ResultCode: 1, ResultDesc: "Method not allowed" });
  }

  const callbackData = req.body?.Body?.stkCallback;
  const checkoutRequestId = callbackData?.CheckoutRequestID;
  if (!checkoutRequestId || typeof callbackData.ResultCode !== "number") {
    return res.status(400).json({ ResultCode: 1, ResultDesc: "Invalid callback payload" });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error("Payment callback storage is not configured.");
    return res.status(503).json({ ResultCode: 1, ResultDesc: "Storage unavailable" });
  }

  const items = callbackData.CallbackMetadata?.Item || [];
  const metadata = Object.fromEntries(items.map(item => [item.Name, item.Value]));
  const record = {
    checkoutRequestId,
    merchantRequestId: callbackData.MerchantRequestID || null,
    resultCode: callbackData.ResultCode,
    resultDescription: callbackData.ResultDesc || "",
    status: callbackData.ResultCode === 0 ? "paid" : "failed",
    receiptNumber: metadata.MpesaReceiptNumber || null,
    amount: metadata.Amount ?? null,
    phoneNumber: metadata.PhoneNumber ? String(metadata.PhoneNumber) : null,
    transactionDate: metadata.TransactionDate || null,
    updatedAt: new Date().toISOString()
  };

  try {
    await put(`payments/${checkoutRequestId}.json`, JSON.stringify(record), {
      access: "private",
      contentType: "application/json",
      allowOverwrite: true,
      cacheControlMaxAge: 60
    });
    return res.status(200).json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (error) {
    console.error("Payment callback persistence failed:", error?.message || "Unknown error");
    return res.status(503).json({ ResultCode: 1, ResultDesc: "Could not save callback" });
  }
}
