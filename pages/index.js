import { useState } from "react";

export default function Home() {
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  async function handlePay(event) {
    event.preventDefault();
    setNotice(null);
    setLoading(true);
    try {
      const response = await fetch("/api/stkpush", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, amount })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Payment request failed.");
      setNotice({ type: "success", text: data.message });
    } catch (error) {
      setNotice({ type: "error", text: error.message || "Something went wrong. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="payment-card">
        <div className="brand-mark">B</div>
        <p className="eyebrow">BELTAH TECH</p>
        <h1>Beltah Pay</h1>
        <p className="subtitle">Simple, secure M-PESA payments.</p>
        <form onSubmit={handlePay}>
          <label htmlFor="phone">M-PESA phone number</label>
          <input id="phone" inputMode="tel" autoComplete="tel" placeholder="07XXXXXXXX or 2547XXXXXXXX" value={phone} onChange={e => setPhone(e.target.value)} required />
          <label htmlFor="amount">Amount (KES)</label>
          <input id="amount" type="number" min="1" max="250000" step="1" placeholder="Enter amount" value={amount} onChange={e => setAmount(e.target.value)} required />
          <button type="submit" disabled={loading}>{loading ? "Sending request…" : "Send M-PESA prompt"}</button>
        </form>
        {notice && <div className={`notice ${notice.type}`} role="status">{notice.text}</div>}
        <div className="secure-note"><span>●</span> Your payment request is processed securely</div>
        <p className="footnote">You will receive an M-PESA prompt on your phone. Never share your M-PESA PIN.</p>
      </section>
    </main>
  );
}
