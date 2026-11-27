export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ResultCode: 1, ResultDesc: "Method not allowed" });
  }

  const callbackData = req.body?.Body?.stkCallback;
  if (!callbackData) {
    return res.status(400).json({ ResultCode: 1, ResultDesc: "Invalid callback payload" });
  }

  // Acknowledge Safaricom's callback. Persist and reconcile payment results
  // in a database before using this endpoint for production order fulfilment.
  console.info("Daraja STK callback received", {
    checkoutRequestId: callbackData.CheckoutRequestID,
    resultCode: callbackData.ResultCode,
    resultDescription: callbackData.ResultDesc
  });

  return res.status(200).json({ ResultCode: 0, ResultDesc: "Accepted" });
}
