
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CreditCard,
  ShoppingBag,
  CheckCircle,
  MessageCircle,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

function OnlinePayment() {
  const location = useLocation();
  const navigate = useNavigate();

  // Receive order details from Checkout.jsx
  const order = location.state?.order;
  const product = location.state?.product;
  const quantity = location.state?.quantity;
  const items = location.state?.items || [{ ...product, quantity }];
  const [settings, setSettings] = useState(null);
  const [settingsError, setSettingsError] = useState("");
  const [paymentScreenshot, setPaymentScreenshot] = useState(null);
  const [submittingProof, setSubmittingProof] = useState(false);
  const [proofSubmitted, setProofSubmitted] = useState(false);
  const [proofError, setProofError] = useState("");

  useEffect(() => {
    const fetchSettings = async () => {
      const { data, error } = await supabase
        .from("company_settings")
        .select("phone, store_name")
        .maybeSingle();

      if (error) {
        setSettingsError(error.message);
      } else {
        setSettings(data || {});
      }
    };

    fetchSettings();
  }, []);

  const storeName = settings?.store_name || "Havva Organics";
  const whatsappNumberDigits = (settings?.phone || "918921389567").replace(/\D/g, "");
  const whatsappNumber = whatsappNumberDigits.length === 10
    ? `91${whatsappNumberDigits}`
    : whatsappNumberDigits;

  // If someone opens this page directly
  if (!order || !product) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-green-50 px-4">
        <ShoppingBag size={55} className="text-green-700" />

        <h1 className="mt-4 text-2xl font-bold text-green-900">
          No Order Found
        </h1>

        <p className="mt-2 text-center text-gray-500">
          Please place an order before proceeding to payment.
        </p>

        <button
          onClick={() => navigate("/")}
          className="mt-6 rounded-xl bg-green-800 px-6 py-3 font-semibold text-white hover:bg-green-900"
        >
          Continue Shopping
        </button>
      </div>
    );
  }

  const total = Number(order.total);
  const shippingAddress = order.shipping_address || {};
  const addressText = [
    shippingAddress.house,
    shippingAddress.city,
    shippingAddress.state,
    shippingAddress.pincode,
  ].filter(Boolean).join(", ");
  const itemSummary = items
    .map((item) => `${item.name} × ${item.quantity} (₹${Number(item.price).toFixed(2)} each)`)
    .join("; ");
  const orderMessage = `Hello ${storeName}, please verify my UPI order #${order.id}.\nCustomer: ${order.customer_name}\nPhone: ${order.phone}\nDelivery address: ${addressText}\nItems: ${itemSummary}\nTotal: ₹${total.toFixed(2)}\nPlease send me the UPI QR code on WhatsApp.`;
  const openWhatsApp = (message) => {
    const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleProofSubmit = async (event) => {
    event.preventDefault();

    if (!paymentScreenshot) {
      setProofError("Please choose your payment screenshot first.");
      return;
    }

    setSubmittingProof(true);
    setProofError("");

    try {
      const fileExtension = paymentScreenshot.name.split(".").pop();
      const filePath = `${order.id}/${crypto.randomUUID()}.${fileExtension}`;
      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(filePath, paymentScreenshot, { upsert: false });

      if (uploadError) {
        throw uploadError;
      }

      const { data: proofData } = supabase.storage
        .from("payment-proofs")
        .getPublicUrl(filePath);

      const { error: orderError } = await supabase
        .from("orders")
        .update({
          payment_proof_url: proofData.publicUrl,
          payment_status: "pending",
        })
        .eq("id", order.id);

      if (orderError) {
        throw orderError;
      }


      setProofSubmitted(true);
    } catch (error) {
      setProofError(error.message || "Could not submit payment proof.");
    } finally {
      setSubmittingProof(false);
    }
  };

  return (
    <div className="min-h-screen bg-green-50 px-4 py-8">
      <div className="mx-auto max-w-3xl">

        {/* Back Button */}
        <button
          onClick={() => navigate(-1)}
          className="mb-6 flex items-center gap-2 rounded-lg bg-white px-4 py-2 shadow-sm hover:bg-gray-100"
        >
          <ArrowLeft size={18} />
          Back
        </button>

        <div className="rounded-2xl bg-white p-6 shadow-sm md:p-8">

          {/* Header */}
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-800">
              <CreditCard size={30} />
            </div>

            <h1 className="mt-4 text-3xl font-bold text-green-900">
              Complete Your Payment
            </h1>

            <p className="mt-2 text-gray-500">
              Contact the admin to receive your order's UPI QR code on WhatsApp.
            </p>
          </div>

          {/* Product Details */}
          <div className="mt-8 rounded-2xl border border-green-100 bg-green-50 p-5">
            <h2 className="font-bold text-green-900">
              Order Details
            </h2>

            <div className="mt-4 space-y-3">
              {items.map((item) => (
                <div key={item.id} className="flex items-center gap-4">
                  <div className="h-16 w-16 overflow-hidden rounded-xl bg-white">
                    {item.images?.[0] ? (
                      <img
                        src={item.images[0]}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <ShoppingBag className="text-green-700" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-800">{item.name}</h3>
                    <p className="mt-1 text-sm text-gray-500">
                      Quantity: {item.quantity}
                    </p>
                    <p className="mt-1 font-semibold text-green-700">
                      ₹{Number(item.price).toFixed(2)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Total */}
            <div className="mt-5 flex items-center justify-between border-t border-green-200 pt-5">

              <span className="text-lg font-semibold text-gray-700">
                Total Amount
              </span>

              <span className="text-2xl font-bold text-green-900">
                ₹{total.toFixed(2)}
              </span>

            </div>

          </div>

          {/* Payment Information */}
          <div className="mt-6 rounded-xl bg-yellow-50 p-5">

            <div className="flex gap-3">

              <CheckCircle
                size={22}
                className="mt-0.5 shrink-0 text-yellow-700"
              />

              <div>
                <h3 className="font-semibold text-yellow-800">Next steps</h3>

                <p className="mt-1 text-sm leading-relaxed text-yellow-700">
                  Send your order request to the admin. They will verify it and
                  send the UPI QR code to you on WhatsApp. Pay ₹{total.toFixed(2)}
                  only after receiving the QR, then send your payment confirmation
                  to the admin.
                </p>
              </div>

            </div>

          </div>

          <button
            onClick={() =>
              openWhatsApp(
                orderMessage
              )
            }
            className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-green-800 px-5 py-4 text-lg font-semibold text-white shadow-md transition hover:bg-green-900"
          >
            <MessageCircle size={22} />
            Send order to admin on WhatsApp
          </button>
          {settingsError && (
            <p className="mt-2 text-center text-sm text-yellow-700">
              Could not load the saved WhatsApp contact. Using the default contact number.
            </p>
          )}

          <button
            onClick={() =>
              openWhatsApp(
                `Hello ${storeName}, I have paid ₹${total.toFixed(2)} for order #${order.id} via UPI. Please verify the payment and confirm my order.`
              )
            }
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-green-700 px-5 py-3 font-semibold text-green-800 hover:bg-green-50"
          >
            <MessageCircle size={20} />
            I have paid — send confirmation
          </button>

          {/* Payment Proof */}
          <form
            onSubmit={handleProofSubmit}
            className="mt-8 rounded-2xl border border-green-200 bg-green-50 p-5"
          >
            <h2 className="font-bold text-green-900">
              After you pay
            </h2>

            <p className="mt-1 text-sm leading-relaxed text-gray-600">
              You can also upload a payment screenshot here for the admin to review.
              Your payment stays pending until the admin verifies it.
            </p>

            <label
              htmlFor="payment-screenshot"
              className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-green-400 bg-white px-4 py-4 text-sm font-semibold text-green-800 hover:bg-green-50"
            >
              <Upload size={18} />
              {paymentScreenshot ? paymentScreenshot.name : "Choose payment screenshot"}
            </label>
            <input
              id="payment-screenshot"
              type="file"
              accept="image/*"
              onChange={(event) => setPaymentScreenshot(event.target.files?.[0] || null)}
              className="sr-only"
            />

            {proofError && (
              <p className="mt-3 text-sm font-medium text-red-700">{proofError}</p>
            )}

            <button
              type="submit"
              disabled={submittingProof || proofSubmitted}
              className="mt-4 w-full rounded-xl bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {proofSubmitted
                ? "Payment screenshot submitted"
                : submittingProof
                  ? "Submitting..."
                  : "Submit payment screenshot"}
            </button>
          </form>

        </div>
      </div>
    </div>
  );
}

export default OnlinePayment;

