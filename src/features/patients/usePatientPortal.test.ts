import { describe, expect, it } from "vitest";
import { buildPortalLabData, type OrderWithItems } from "./usePatientPortal";

const baseOrder: OrderWithItems = {
  id: "order-1",
  created_at: "2026-12-02T12:00:00.000Z",
  status: "completada",
  total_amount: 0,
  access_pin: "ABCD1234EF",
  org_name: "Laboratorio Clinico Rivalta C.A",
  org_logo_url: "https://example.invalid/logo.png",
  org_address: "Av. 6 Las Acacias",
  org_phone: "0424-7522178",
  org_email: "lab@rivalta.test",
  org_primary_color: "#b91c1c",
  org_secondary_color: "#1e293b",
  org_watermark_url: "https://example.invalid/watermark.png",
  org_report_footer_text: "Pie de informe",
  order_seq: 14,
  firma_url: "https://example.invalid/firma.png",
  firma_name: "Lic. Rivalta",
  sello_url: "https://example.invalid/sello.png",
  signature_footer_text: "Lic. Rivalta\nMPPS 1234",
  report_template: "rivalta",
  departmentOrder: ["MICROBIOLOGIA"],
  items: [],
};

describe("buildPortalLabData", () => {
  it("uses order organization fields even when no URL brand is loaded", () => {
    expect(buildPortalLabData(baseOrder, null)).toEqual({
      name: "Laboratorio Clinico Rivalta C.A",
      address: "Av. 6 Las Acacias",
      phone: "0424-7522178",
      email: "lab@rivalta.test",
      logo: "https://example.invalid/logo.png",
      watermark: "https://example.invalid/watermark.png",
      primary_color: "#b91c1c",
      secondary_color: "#1e293b",
      report_footer_text: "Pie de informe",
    });
  });

  it("falls back to public brand fields when order fields are missing", () => {
    const minimalOrder: OrderWithItems = {
      ...baseOrder,
      org_address: null,
      org_phone: null,
      org_email: null,
      org_primary_color: null,
      org_secondary_color: null,
      org_watermark_url: null,
      org_report_footer_text: null,
    };

    expect(
      buildPortalLabData(minimalOrder, {
        name: "Brand Name",
        address: "Brand Address",
        phone: "0212-1111111",
        email: "brand@lab.test",
        logo_url: "https://example.invalid/brand-logo.png",
        primary_color: "#0ea5e9",
        secondary_color: "#334155",
        watermark_url: "https://example.invalid/brand-wm.png",
        report_footer_text: "Brand footer",
      }),
    ).toEqual({
      name: "Laboratorio Clinico Rivalta C.A",
      address: "Brand Address",
      phone: "0212-1111111",
      email: "brand@lab.test",
      logo: "https://example.invalid/logo.png",
      watermark: "https://example.invalid/brand-wm.png",
      primary_color: "#0ea5e9",
      secondary_color: "#334155",
      report_footer_text: "Brand footer",
    });
  });
});
