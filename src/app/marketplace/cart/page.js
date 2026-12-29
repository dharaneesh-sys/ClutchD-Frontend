"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart, Minus, Plus, Trash2, Tag, ArrowLeft, ShieldCheck, Truck } from "lucide-react";
import { useCartStore } from "@/store/cartStore";
import { ProductImage } from "@/components/marketplace/ProductImage";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatCurrency } from "@/lib/utils";

const DELIVERY_FREE_THRESHOLD = 500;
const DELIVERY_CHARGE = 49;

export default function CartPage() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const couponCode = useCartStore((s) => s.couponCode);
  const discount = useCartStore((s) => s.discount);
  const removeItem = useCartStore((s) => s.removeItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const applyCoupon = useCartStore((s) => s.applyCoupon);

  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");
  const [showCoupon, setShowCoupon] = useState(false);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0),
    [items],
  );

  const deliveryCharge =
    subtotal >= DELIVERY_FREE_THRESHOLD || subtotal === 0 ? 0 : DELIVERY_CHARGE;

  const total = Math.max(0, subtotal - discount) + deliveryCharge;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) {
      setCouponError("Please enter a coupon code");
      setCouponSuccess("");
      return;
    }
    setCouponError("");
    setCouponSuccess("");
    const result = await applyCoupon(code);
    if (result.success) {
      setCouponSuccess(result.message);
      setCouponInput("");
      setShowCoupon(false);
    } else {
      setCouponError(result.message);
    }
  };

  const handleQuantityChange = (productId, newQty) => {
    if (newQty <= 0) {
      removeItem(productId);
    } else {
      updateQuantity(productId, newQty);
    }
  };

  /* ── Empty State ───────────────────────────────────────────────── */

if (items.length === 0) {
    return (
      <div className="p-4 animate-fade-in-up">
        <div className="mx-auto max-w-md">
          <EmptyState
            icon={ShoppingCart}
            title="Your Cart is Empty"
            description="Looks like you haven't added anything yet. Browse our marketplace to find great products."
            action={
              <Button onClick={() => router.push("/marketplace")}>
                <ShoppingCart size={16} className="mr-2" />
                Start Shopping
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  /* ── Cart Layout ───────────────────────────────────────────────── */

  return (
    <div className="animate-fade-in-up p-4">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-6 space-y-3">
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1 text-xs font-medium text-text-muted transition-colors hover:text-foreground"
          >
            <ArrowLeft size={14} />
            Continue shopping
          </Link>

          <div className="flex items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Shopping Cart</h1>
              <p className="mt-0.5 text-sm text-text-muted">
                {items.length} item{items.length !== 1 ? "s" : ""} ready to checkout
              </p>
            </div>
            <span className="rounded-full border border-border-subtle px-3 py-1 text-xs font-semibold text-text-muted">
              {items.length} item{items.length !== 1 ? "s" : ""}
            </span>
          </div>

          {deliveryCharge > 0 ? (
            <div className="rounded-2xl border border-border-subtle bg-surface-container-low p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-text-muted">
                  <Truck size={13} />
                  Add {formatCurrency(DELIVERY_FREE_THRESHOLD - subtotal)} for free delivery
                </span>
                <span className="tabular-nums font-semibold text-text-primary">
                  {Math.round((subtotal / DELIVERY_FREE_THRESHOLD) * 100)}%
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-soft">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${Math.min(100, (subtotal / DELIVERY_FREE_THRESHOLD) * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-2xl bg-success/10 px-3 py-2.5 text-xs font-medium text-success">
              <Truck size={14} />
              You&apos;ve unlocked free delivery on this order.
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6 lg:flex-row">
          {/* ── Items List ─────────────────────────────────────────────── */}
          <div className="flex-1 space-y-4">
            {items.map((item, index) => (
              <div
                key={item.productId}
                className="surface-card rounded-2xl p-4 animate-fade-in-up"
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <div className="flex items-start gap-4">
                  {/* Image */}
                  <div className="h-20 w-20 flex-shrink-0 sm:h-24 sm:w-24">
                    <ProductImage
                      src={item.image}
                      alt={item.name}
                      productName={item.name}
                      className="rounded-xl"
                    />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <h3 className="truncate text-sm font-semibold text-foreground sm:text-base">
                      {item.name}
                    </h3>

                    {item.vendorId && (
                      <p className="mt-0.5 text-xs text-text-dim">
                        Vendor #{item.vendorId}
                      </p>
                    )}

                    <p className="mt-1 text-lg font-bold text-text-primary">
                      {formatCurrency(Number(item.price))}
                    </p>

                    {/* Quantity stepper */}
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() =>
                            handleQuantityChange(
                              item.productId,
                              item.quantity - 1,
                            )
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-border-subtle bg-surface text-text-muted transition-all hover:bg-surface-soft hover:text-foreground active:scale-95"
                          aria-label="Decrease quantity"
                        >
                          <Minus size={14} />
                        </button>

                        <span className="tabular-nums w-10 text-center text-sm font-medium text-foreground">
                          {item.quantity}
                        </span>

                        <button
                          onClick={() =>
                            handleQuantityChange(
                              item.productId,
                              item.quantity + 1,
                            )
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-border-subtle bg-surface text-text-muted transition-all hover:bg-surface-soft hover:text-foreground active:scale-95"
                          aria-label="Increase quantity"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right: line total + remove */}
                  <div className="flex flex-shrink-0 flex-col items-end gap-2">
                    <p className="tabular-nums text-sm font-semibold text-foreground">
                      {formatCurrency(Number(item.price) * item.quantity)}
                    </p>
                    <button
                      onClick={() => removeItem(item.productId)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-text-dim transition-all hover:bg-danger/10 hover:text-danger"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* ── Summary Sidebar ────────────────────────────────────────── */}
          <div className="w-full lg:w-80 xl:w-96">
            <div className="surface-card lg:sticky lg:top-4 space-y-5 rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-foreground">
                Order Summary
              </h2>

              {/* Totals */}
              <div className="space-y-3 text-sm">
                <SummaryRow label="Subtotal" value={formatCurrency(subtotal)} />

                {discount > 0 && (
                  <SummaryRow
                    label={
                      <span className="flex items-center gap-1 text-success">
                        <Tag size={12} /> Discount
                      </span>
                    }
                    value={
                      <span className="text-success">
                        &minus;{formatCurrency(discount)}
                      </span>
                    }
                  />
                )}

                <SummaryRow
                  label="Delivery"
                  value={
                    deliveryCharge === 0 ? (
                      <span className="text-success">FREE</span>
                    ) : (
                      formatCurrency(deliveryCharge)
                    )
                  }
                />

                <div className="border-t border-border-subtle pt-3">
                  <SummaryRow
                    label={<span className="font-semibold">Total</span>}
                    value={
                      <span className="text-lg font-bold text-primary tabular-nums">
                        {formatCurrency(total)}
                      </span>
                    }
                  />
                </div>
              </div>

              {/* Free delivery hint */}
              {deliveryCharge > 0 && (
                <p className="text-xs text-text-dim">
                  Add items worth{" "}
                  {formatCurrency(DELIVERY_FREE_THRESHOLD - subtotal)} more for
                  free delivery.
                </p>
              )}

              {/* Coupon */}
              <div>
                {couponCode || couponSuccess ? (
                  <div className="flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
                    <Tag size={14} />
                    <span>
                      Coupon <strong>{couponCode.toUpperCase()}</strong> applied
                    </span>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowCoupon((v) => !v)}
                    className="flex items-center gap-1 text-sm text-primary-light transition-colors hover:text-primary"
                  >
                    <Tag size={14} />
                    {showCoupon ? "Hide coupon" : "Have a coupon?"}
                  </button>
                )}

                {showCoupon && !couponCode && (
                  <div className="mt-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value);
                          setCouponError("");
                        }}
                        placeholder="Enter coupon code"
                        className="flex-1 h-10 rounded-xl border border-border-subtle bg-surface px-3 text-sm text-foreground placeholder:text-text-dim transition-all focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleApplyCoupon()
                        }
                      />
                      <button
                        onClick={handleApplyCoupon}
                        className="active-press h-10 rounded-xl border border-primary/30 bg-primary/20 px-4 text-sm font-medium text-primary-light transition-all hover:bg-primary/30"
                      >
                        Apply
                      </button>
                    </div>
                    {couponError && (
                      <p className="mt-1.5 text-xs text-danger">
                        {couponError}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Checkout CTA */}
              <Button
                className="w-full"
                size="lg"
                onClick={() => router.push("/marketplace/checkout")}
              >
                Proceed to Checkout
              </Button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-text-dim">
                <ShieldCheck size={12} />
                Secure checkout · Genuine parts only
              </p>

              <Link
                href="/marketplace"
                className="block text-center text-sm text-text-muted transition-colors hover:text-text-primary"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Summary Row Helper ─────────────────────────────────────────── */

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-text-muted">{label}</span>
      <span className="tabular-nums font-medium text-foreground">{value}</span>
    </div>
  );
}
