import {
  getReportComponent,
  REPORT_TEMPLATES,
  getTestTemplateReportComponent,
  TEST_TEMPLATE_REPORT_TEMPLATES,
  type UnifiedReportProps,
} from "./orderReportDispatcher";
import type { FC } from "react";
import type { OrderRow } from "@/features/orders/schemas";
import { UnifiedTestReportPDF } from "./unifiedTestReportPDF";
import { UnifiedTestReportRivalta } from "./UnifiedTestReportRivalta";
import { TestReportPDF } from "./testReportGenerator";
import { TestReportRivaltaPDF } from "./testReportRivaltaGenerator";

describe("orderReportDispatcher", () => {
  it("should return default UnifiedTestReportPDF when template key is undefined, null, empty or 'default'", () => {
    expect(getReportComponent()).toBe(REPORT_TEMPLATES.default);
    expect(getReportComponent(null)).toBe(REPORT_TEMPLATES.default);
    expect(getReportComponent("")).toBe(REPORT_TEMPLATES.default);
    expect(getReportComponent("default")).toBe(REPORT_TEMPLATES.default);
    expect(getReportComponent("DEFAULT")).toBe(REPORT_TEMPLATES.default);
    expect(getReportComponent("  default  ")).toBe(REPORT_TEMPLATES.default);
  });

  it("should return UnifiedTestReportPDF when template key is unknown", () => {
    expect(getReportComponent("non_existent_template")).toBe(REPORT_TEMPLATES.default);
    expect(getReportComponent("random-lab-123")).toBe(REPORT_TEMPLATES.default);
  });

  it("should return UnifiedTestReportRivalta when template key is rivalta (case-insensitive and trimmed)", () => {
    expect(getReportComponent("rivalta")).toBe(REPORT_TEMPLATES.rivalta);
    expect(getReportComponent("Rivalta")).toBe(REPORT_TEMPLATES.rivalta);
    expect(getReportComponent("RIVALTA")).toBe(REPORT_TEMPLATES.rivalta);
    expect(getReportComponent("  rivalta  ")).toBe(REPORT_TEMPLATES.rivalta);
  });

  describe("getTestTemplateReportComponent", () => {
    it("should return default TestReportPDF when template key is undefined, null, empty or 'default'", () => {
      expect(getTestTemplateReportComponent()).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.default);
      expect(getTestTemplateReportComponent(null)).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.default);
      expect(getTestTemplateReportComponent("")).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.default);
      expect(getTestTemplateReportComponent("default")).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.default);
      expect(getTestTemplateReportComponent("DEFAULT")).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.default);
      expect(getTestTemplateReportComponent("  default  ")).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.default);
    });

    it("should return TestReportPDF when template key is unknown", () => {
      expect(getTestTemplateReportComponent("non_existent_template")).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.default);
      expect(getTestTemplateReportComponent("random-lab-123")).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.default);
    });

    it("should return TestReportRivaltaPDF when template key is rivalta (case-insensitive and trimmed)", () => {
      expect(getTestTemplateReportComponent("rivalta")).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.rivalta);
      expect(getTestTemplateReportComponent("Rivalta")).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.rivalta);
      expect(getTestTemplateReportComponent("RIVALTA")).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.rivalta);
      expect(getTestTemplateReportComponent("  rivalta  ")).toBe(TEST_TEMPLATE_REPORT_TEMPLATES.rivalta);
    });
  });

  describe("Rendering reports with hide_table_header", () => {
    const dummyOrder: OrderRow = {
      id: "order-1",
      org_id: "org-1",
      patient_id: "patient-1",
      order_seq: 1,
      status: "completada" as const,
      payment_status: "paid" as const,
      total_amount: 0,
      total_bs: null,
      is_exempted: false,
      exchange_rate: null,
      access_pin: null,
      firma_url: null,
      firma_name: null,
      sello_url: null,
      signature_footer_text: null,
      notes: null,
      created_at: "2026-10-11T12:00:00.000Z",
      created_by: "user-1",
      updated_at: "2026-10-11T12:00:00.000Z",
      completed_at: null,
    };

    const dummyOrderItems = [
      {
        test_name: "Anca P",
        category: "INMUNOLOGIA",
        resolved_sort_order: 1,
        method_name: "ELISA",
        test_templates: {
          category: "INMUNOLOGIA",
          result_type: "STANDARD",
          schema: JSON.stringify({ hide_table_header: true }),
        },
        results_data: {
          hide_table_header: true,
          sections: [
            {
              name: "",
              fields: [
                {
                  id: "field-1",
                  label: "Anca P",
                  type: "text",
                  value: "ANCA P .......... 0,00\nValores de referencia",
                },
              ],
            },
          ],
        },
      },
    ];

    const dummyPatient = {
      name: "PACIENTE DE PRUEBA",
      id: "14822455",
      age: "30",
      gender: "Masculino",
    };

    const dummyLab = {
      name: "Laboratorio Instumed",
      address: "Calle 14",
      phone: "0271-2587845",
      email: "lab@prueba.com",
    };

    it("renders UnifiedTestReportPDF, UnifiedTestReportPalermo and UnifiedTestReportRivalta without errors", () => {
      const components = [
        REPORT_TEMPLATES.default,
        REPORT_TEMPLATES.palermo,
        REPORT_TEMPLATES.rivalta,
      ];

      for (const ReportComponent of components) {
        expect(() => {
          (ReportComponent as FC<UnifiedReportProps>)({
            orden: dummyOrder,
            orderItems: dummyOrderItems,
            patientData: dummyPatient,
            labData: dummyLab,
          });
        }).not.toThrow();
      }
    });

    it("still renders when one exam has malformed stored results (B-05)", () => {
      const brokenItem = { ...dummyOrderItems[0], id: "broken-item", results_data: "{not valid json", test_templates: { schema: "{also broken" } };
      for (const ReportComponent of [REPORT_TEMPLATES.default, REPORT_TEMPLATES.palermo, REPORT_TEMPLATES.rivalta]) {
        expect(() => {
          (ReportComponent as FC<UnifiedReportProps>)({
            orden: dummyOrder,
            orderItems: [...dummyOrderItems, brokenItem],
            patientData: dummyPatient,
            labData: dummyLab,
          });
        }).not.toThrow();
      }
    });

    it("preserves custom microbiology template_schema fields when rendered from portal-shaped items", () => {
      const customMicroSchema = {
        microbiology_fields: [
          { id: "f1", key: "sample_type", label: "TIPO DE CULTIVO ", fixed: true },
          { id: "f2", key: "gram_stain", label: "TIPO DE MUESTRA ", fixed: true },
          { id: "f3", key: "extra_gram", label: "COLORACION DE GRAM ", fixed: false },
          { id: "f4", key: "culture_result", label: "Resultado del Cultivo", fixed: true },
        ],
      };

      const portalMicroItem = {
        test_name: "Urocultivo",
        category: "MICROBIOLOGIA",
        resolved_sort_order: 1,
        template_schema: customMicroSchema,
        test_templates: {
          category: "MICROBIOLOGIA",
          result_type: "MICROBIOLOGY",
          schema: customMicroSchema,
        },
        results_data: {
          result_type: "MICROBIOLOGY",
          sample_type: "UROCULTIVO",
          gram_stain: "ORINA",
          extra_fields: {
            extra_gram: "Se observan Leucocitos PMN y Bacilos gramnegativos moderada cantidad.",
          },
          culture_mode: "germs",
          isolated_germs: ["Desarrollo de Escherichia coli (Mas de 100.000 UFC/mL)"],
          antibiogram: [{ antibiotic_id: "ab-1", antibiotic_name: "Amikacina", sensitivity: "S" }],
        },
      };

      const inspectTree = (node: unknown, out: string[] = []): string[] => {
        if (typeof node === "string") {
          out.push(node);
          return out;
        }
        if (Array.isArray(node)) {
          node.forEach((child) => inspectTree(child, out));
          return out;
        }
        if (node && typeof node === "object") {
          const el = node as { type?: unknown; props?: { children?: unknown; data?: unknown } };
          if (typeof el.type === "function") {
            const rendered = (el.type as (p: unknown) => unknown)(el.props);
            inspectTree(rendered, out);
          } else if (el.props?.children !== undefined) {
            inspectTree(el.props.children, out);
          }
        }
        return out;
      };

      for (const ReportComponent of [REPORT_TEMPLATES.default, REPORT_TEMPLATES.palermo, REPORT_TEMPLATES.rivalta]) {
        const tree = (ReportComponent as FC<UnifiedReportProps>)({
          orden: dummyOrder,
          orderItems: [portalMicroItem],
          patientData: dummyPatient,
          labData: dummyLab,
        });
        const text = inspectTree(tree).join(" ");
        expect(text).toContain("TIPO DE CULTIVO");
        expect(text).toContain("TIPO DE MUESTRA");
        expect(text).toContain("COLORACION DE GRAM");
        expect(text).toContain("Se observan Leucocitos PMN y Bacilos gramnegativos moderada cantidad.");
        expect(text).not.toContain("Coloración de Gram / Examen Directo");
      }
    });
  });
});
