// Seller fields on the PO that have a matching column on the vendor record.
// Seller Reference and Quote Reference have none and are always typed.
const SELLER_FIELD_SOURCES = {
  seller_license_no: "trade_license_number",
  seller_email: "email",
  seller_phone: "phone",
  seller_address: "address",
};

const clean = (value) => String(value ?? "").trim();

export const vendorSellerDetails = (vendor) =>
  Object.fromEntries(
    Object.entries(SELLER_FIELD_SOURCES).map(([field, source]) => [
      field,
      clean(vendor?.[source]),
    ]),
  );

/**
 * Copy a vendor's details into the empty seller fields. Text the user entered
 * is kept; a value that only came from the previous vendor's record is replaced,
 * so one seller's licence or contact never stays on another seller's order.
 */
export const applyVendorSellerDetails = (form, details, previousDetails = {}) => {
  const changes = Object.fromEntries(
    Object.keys(SELLER_FIELD_SOURCES)
      .filter((field) => {
        const current = clean(form[field]);
        return (
          (!current || current === previousDetails[field]) &&
          current !== details[field]
        );
      })
      .map((field) => [field, details[field]]),
  );
  return Object.keys(changes).length ? { ...form, ...changes } : form;
};
