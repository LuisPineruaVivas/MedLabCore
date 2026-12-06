import { useMemo } from "react";
import { PdfPreview } from "@/components/PdfPreview";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DynamicTestReportPDF } from "@/lib/orderReportDispatcher";
import type { OrderRow } from "@/features/orders/schemas";

// ── Dummy data used only for the live preview ─────────────────────────────────

export const DUMMY_PATIENT = {
  name: "PACIENTE DE PRUEBA",
  id: "12345678",
  age: "35 Años",
  gender: "Masculino",
};

/** Minimal OrderRow shape needed to render the PDF without errors */
export const DUMMY_ORDER: OrderRow = {
  id: "preview-00000000-0000-0000-0000-000000000000",
  org_id: "preview",
  patient_id: "preview",
  order_seq: 1,
  status: "pendiente",
  payment_status: "unpaid",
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
  created_at: new Date().toISOString(),
  created_by: "preview",
  updated_at: new Date().toISOString(),
  completed_at: null,
};

export const DUMMY_ORDER_ITEMS = [
  {
    test_name: "Glucosa",
    category: "QUÍMICA SANGUÍNEA",
    resolved_sort_order: 1,
    method_name: null as string | null,
    test_templates: { category: "QUÍMICA SANGUÍNEA", result_type: "STANDARD", schema: null as string | null },
    results_data: {
      sections: [
        {
          name: "",
          fields: [
            {
              id: "glucose",
              label: "Glucosa",
              type: "number",
              value: "95",
              unit: "mg/dL",
              reference_ranges: [{ min: 70, max: 110, label: "70 - 110", gender: null as string | null, age_min: null as number | null, age_max: null as number | null }],
            },
          ],
        },
      ],
    },
  },
  {
    test_name: "Hemoglobina",
    category: "HEMATOLOGÍA",
    resolved_sort_order: 1,
    method_name: null as string | null,
    test_templates: { category: "HEMATOLOGÍA", result_type: "STANDARD", schema: null },
    results_data: {
      sections: [
        {
          name: "",
          fields: [
            {
              id: "hgb",
              label: "Hemoglobina",
              type: "number",
              value: "14.5",
              unit: "g/dL",
              reference_ranges: [{ min: 12, max: 18, label: "12 - 18", gender: null as string | null, age_min: null as number | null, age_max: null as number | null }],
            },
            {
              id: "hct",
              label: "Hematocrito",
              type: "number",
              value: "43",
              unit: "%",
              reference_ranges: [{ min: 36, max: 54, label: "36 - 54", gender: null as string | null, age_min: null as number | null, age_max: null as number | null }],
            },
          ],
        },
      ],
    },
  },
  {
    test_name: "Observaciones clínicas",
    category: "HEMATOLOGÍA",
    resolved_sort_order: 2,
    method_name: null as string | null,
    test_templates: { category: "HEMATOLOGÍA", result_type: "STANDARD", schema: { hide_table_header: true } },
    results_data: {
      hide_table_header: true,
      sections: [
        {
          name: "Observaciones",
          fields: [
            {
              id: "obs",
              label: "Observaciones",
              type: "text",
              value: "Sin hallazgos significativos.",
              unit: null as string | null,
              reference_ranges: [] as unknown[],
            },
          ],
        },
      ],
    },
  },
];

// ── Component ─────────────────────────────────────────────────────────────────

type PreviewLabData = {
  name?: string;
  address?: string;
  phone?: string;
  email?: string;
  logo?: string | null;
  watermark?: string | null;
  primary_color?: string;
  secondary_color?: string;
  report_footer_text?: string | null;
};


interface ReportPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labData: PreviewLabData;
  reportTemplate?: string;
}

export function ReportPreviewModal({
  open,
  onOpenChange,
  labData,
  reportTemplate = "default",
}: ReportPreviewModalProps) {
  // Only memoize so the PDF doesn't re-render on every keystroke outside the modal
  const { name, address, phone, email, logo, watermark, primary_color, secondary_color, report_footer_text } = labData;
  const stableLabData = useMemo<PreviewLabData>(
    () => ({ name, address, phone, email, logo, watermark, primary_color, secondary_color, report_footer_text }),
    [name, address, phone, email, logo, watermark, primary_color, secondary_color, report_footer_text]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-5xl h-[90vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 py-4 border-b shrink-0">
          <DialogTitle className="text-base">
            Vista previa del informe
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              — datos de muestra, no corresponden a una orden real
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          {open && (
            <PdfPreview width="100%" height="100%" style={{ border: "none" }}>
              <DynamicTestReportPDF
                reportTemplate={reportTemplate}
                orden={DUMMY_ORDER}
                orderItems={DUMMY_ORDER_ITEMS}
                departmentOrder={["QUÍMICA SANGUÍNEA", "HEMATOLOGÍA"]}
                patientData={DUMMY_PATIENT}
                labData={stableLabData}
              />
            </PdfPreview>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
