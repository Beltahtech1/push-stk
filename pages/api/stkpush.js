const normalizePhone = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  if (/^0[17]\d{8}$/.test(digits)) return "254" + digits.slice(1);
  if (/^[17]\d{8}$/.test(digits)) return "254" + digits;
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  return null;
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }

  const phone = normalizePhone(req.body?.phone);
  const amount = Number(req.body?.amount);
  if (!phone) return res.status(400).json({ success: false, message: "Enter a valid Kenyan Safaricom number." });
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 250000) {
    return res.status(400).json({ success: false, message: "Amount must be a whole number between KSh 1 and KSh 250,000." });
  }

  const { DARAJA_CONSUMER_KEY, DARAJA_CONSUMER_SECRET, DARAJA_PASSKEY } = process.env;
  const shortcode = process.env.DARAJA_SHORTCODE;
  const environment = process.env.DARAJA_ENV === "production" ? "production" : "sandbox";
  const baseUrl = environment === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";
  const callbackUrl = process.env.DARAJA_CALLBACK_URL || (process.env.VERCEL_URL ? \`https://\${process.env.VERCEL_URL}/api/callback\` : "");

  if (!DARAJA_CONSUMER_KEY || !DARAJA_CONSUMER_SECRET || !DARAJA_PASSKEY || !shortcode || !callbackUrl) {
    return res.status(500).json({ success: false, message: "Payment service is not fully configured. Please contact the administrator." });
  }

  try {
    const auth = Buffer.from(\`\${DARAJA_CONSUMER_KEY}:\${DARAJA_CONSUMER_SECRET}\`).toString("base64");
    const tokenResponse = await fetch(\`\${baseUrl}/oauth/v1/generate?grant_type=client_credentials\`, {
      headers: { Authorization: \`Basic \${auth}\` }
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) {
      console.error("Daraja OAuth failed:", tokenData);
      return res.status(502).json({ success: false, message: "Could not authenticate with the payment provider." });
    }

    const timestamp = new Date().toISOString().replace(/[-T:.Z]/g, "").slice(0, 14);
    const password = Buffer.from(\`\${shortcode}\${DARAJA_PASSKEY}\${timestamp}\`).toString("base64");
    const stkResponse = await fetch(\`\${baseUrl}/mpesa/stkpush/v1/processrequest\`, {
      method: "POST",
      headers: { Authorization: \`Bearer \${tokenData.access_token}\`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: process.env.DARAJA_TRANSACTION_TYPE || "CustomerBuyGoodsOnline",
        Amount: amount,
        PartyA: phone,
        PartyB: shortcode,
        PhoneNumber: phone,
        CallBackURL: callbackUrl,
        AccountReference: "BeltahPay",
        TransactionDesc: "Payment via Beltah Pay"
      })
    });
    const data = await stkResponse.json();
    if (!stkResponse.ok || data.ResponseCode !== "0") {
      console.error("Daraja STK request failed:", data);
      return res.status(502).json({ success: false, message: data.errorMessage || data.ResponseDescription || "The payment request could not be sent." });
    }

    return res.status(200).json({
      success: true,
      message: data.CustomerMessage || "STK Push sent. Check your phone and enter your M-PESA PIN.",
      checkoutRequestId: data.CheckoutRequestID,
      merchantRequestId: data.MerchantRequestID
    });
  } catch (error) {
    console.error("STK Push error:", error);
    return res.status(502).json({ success: false, message: "Unable to reach the payment provider. Please try again." });
  }
}
