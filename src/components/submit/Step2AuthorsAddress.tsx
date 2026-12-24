"use client";

import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  UserCheck,
} from "lucide-react";

export interface AuthorFormItem {
  fullName: string;
  designation: string;
  institution: string;
  email: string;
  mobile: string;
}

export interface AddressFormData {
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
}

interface Step2AuthorsAddressProps {
  authors: AuthorFormItem[];
  address: AddressFormData;
  errors: Record<string, string>;
  onAuthorsChange: (authors: AuthorFormItem[]) => void;
  onAddressChange: (updated: Partial<AddressFormData>) => void;
  onBack: () => void;
  onNext: () => void;
}

const EMPTY_AUTHOR: AuthorFormItem = {
  fullName: "",
  designation: "",
  institution: "",
  email: "",
  mobile: "",
};

export function Step2AuthorsAddress({
  authors,
  address,
  errors,
  onAuthorsChange,
  onAddressChange,
  onBack,
  onNext,
}: Step2AuthorsAddressProps) {
  function updateAuthor(index: number, patch: Partial<AuthorFormItem>) {
    const next = authors.map((a, i) => (i === index ? { ...a, ...patch } : a));
    onAuthorsChange(next);
  }

  function addCoAuthor() {
    if (authors.length >= 12) return;
    onAuthorsChange([...authors, { ...EMPTY_AUTHOR }]);
  }

  function removeCoAuthor(index: number) {
    if (index === 0) return;
    onAuthorsChange(authors.filter((_, i) => i !== index));
  }

  function moveCoAuthor(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (index === 0 || target < 1 || target >= authors.length) return;
    const copy = [...authors];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onAuthorsChange(copy);
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-lg font-serif font-bold text-navy">
              Author Details
            </h3>
            <p className="text-xs text-slate-600">
              Author 1 is designated as the Corresponding Author for all
              editorial correspondence.
            </p>
          </div>
          <button
            type="button"
            onClick={addCoAuthor}
            disabled={authors.length >= 12}
            className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Co-Author</span>
          </button>
        </div>

        {authors.map((author, index) => {
          const isCorresponding = index === 0;
          const prefix = `author_${index}`;
          return (
            <div
              key={index}
              className={`rounded-xl border p-5 space-y-4 ${
                isCorresponding
                  ? "border-gold/60 bg-gold-50/40"
                  : "border-slate-200 bg-white/60"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2">
                  <UserCheck
                    className={`w-4 h-4 ${
                      isCorresponding ? "text-gold-700" : "text-navy"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-bold text-navy">
                    {isCorresponding
                      ? "Author 1 (Corresponding Author)"
                      : `Co-Author ${index + 1}`}
                  </span>
                </div>

                {!isCorresponding && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveCoAuthor(index, -1)}
                      disabled={index === 1}
                      aria-label="Move co-author up"
                      className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-navy disabled:opacity-40"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveCoAuthor(index, 1)}
                      disabled={index === authors.length - 1}
                      aria-label="Move co-author down"
                      className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-navy disabled:opacity-40"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCoAuthor(index)}
                      aria-label="Remove co-author"
                      className="p-1.5 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={author.fullName}
                    onChange={(e) =>
                      updateAuthor(index, { fullName: e.target.value })
                    }
                    placeholder="Dr. Meera Deshmukh"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
                  />
                  {errors[`${prefix}_fullName`] && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors[`${prefix}_fullName`]}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">
                    Designation <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={author.designation}
                    onChange={(e) =>
                      updateAuthor(index, { designation: e.target.value })
                    }
                    placeholder="Assistant Professor"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
                  />
                  {errors[`${prefix}_designation`] && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors[`${prefix}_designation`]}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">
                    Institution / Affiliation{" "}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={author.institution}
                    onChange={(e) =>
                      updateAuthor(index, { institution: e.target.value })
                    }
                    placeholder="Savitribai Phule Pune University"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
                  />
                  {errors[`${prefix}_institution`] && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors[`${prefix}_institution`]}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">
                    Email Address <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="email"
                    value={author.email}
                    onChange={(e) =>
                      updateAuthor(index, { email: e.target.value })
                    }
                    placeholder="author@university.edu"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
                  />
                  {errors[`${prefix}_email`] && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors[`${prefix}_email`]}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">
                    Mobile (10 digits) <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={author.mobile}
                    onChange={(e) =>
                      updateAuthor(index, {
                        mobile: e.target.value.replace(/\D/g, "").slice(0, 10),
                      })
                    }
                    placeholder="9876543210"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
                  />
                  {errors[`${prefix}_mobile`] && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors[`${prefix}_mobile`]}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-4 pt-4 border-t border-slate-200/70">
        <h3 className="text-lg font-serif font-bold text-navy">
          Communication Address
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="addressLine1"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Address Line 1 <span className="text-red-600">*</span>
            </label>
            <input
              id="addressLine1"
              type="text"
              value={address.addressLine1}
              onChange={(e) =>
                onAddressChange({ addressLine1: e.target.value })
              }
              placeholder="Department / Building / Street"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
            />
            {errors.addressLine1 && (
              <p className="text-xs text-red-600 mt-1">{errors.addressLine1}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="addressLine2"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Address Line 2{" "}
              <span className="text-xs font-normal text-slate-500">
                (Optional)
              </span>
            </label>
            <input
              id="addressLine2"
              type="text"
              value={address.addressLine2}
              onChange={(e) =>
                onAddressChange({ addressLine2: e.target.value })
              }
              placeholder="Locality / Landmark"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
            />
          </div>

          <div>
            <label
              htmlFor="city"
              className="block text-xs font-semibold text-navy mb-1"
            >
              City <span className="text-red-600">*</span>
            </label>
            <input
              id="city"
              type="text"
              value={address.city}
              onChange={(e) => onAddressChange({ city: e.target.value })}
              placeholder="Pune"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
            />
            {errors.city && (
              <p className="text-xs text-red-600 mt-1">{errors.city}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="state"
              className="block text-xs font-semibold text-navy mb-1"
            >
              State <span className="text-red-600">*</span>
            </label>
            <input
              id="state"
              type="text"
              value={address.state}
              onChange={(e) => onAddressChange({ state: e.target.value })}
              placeholder="Maharashtra"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
            />
            {errors.state && (
              <p className="text-xs text-red-600 mt-1">{errors.state}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="country"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Country <span className="text-red-600">*</span>
            </label>
            <input
              id="country"
              type="text"
              value={address.country}
              onChange={(e) => onAddressChange({ country: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
            />
            {errors.country && (
              <p className="text-xs text-red-600 mt-1">{errors.country}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="pincode"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Pincode (6 digits) <span className="text-red-600">*</span>
            </label>
            <input
              id="pincode"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={address.pincode}
              onChange={(e) =>
                onAddressChange({
                  pincode: e.target.value.replace(/\D/g, "").slice(0, 6),
                })
              }
              placeholder="411033"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
            />
            {errors.pincode && (
              <p className="text-xs text-red-600 mt-1">{errors.pincode}</p>
            )}
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200/70 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="liquid-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-navy text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Paper Info</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          className="liquid-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-navy hover:bg-navy-600 text-white text-sm font-semibold"
        >
          <span>Review &amp; Submit</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
