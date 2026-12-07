import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { supabase } from "@/integrations/supabase/client";
import type { OrderItemRow } from "@/features/orders/schemas";
import type { PublicOrgBrand } from "@/features/patientPortal/useOrgPatientPortal";

export interface PatientPortalOrderItem extends OrderItemRow {
  category?: string;
  resolved_sort_order?: number;
  template_schema?: Record<string, unknown> | null;
  test_templates?: {
    schema?: unknown;
    category?: string | null;
    result_type?: string | null;
  } | null;
}

interface PatientSession {
  patient_id: string;
  patient_info: {
    first_name: string;
    last_name: string;
    id_number: string;
    date_of_birth: string;
    gender: string;
    phone?: string;
    email?: string;
  };
}

export interface OrderWithItems {
  id: string;
  created_at: string;
  status: string;
  total_amount: number;
  access_pin: string;
  org_name: string;
  org_logo_url?: string;
  org_address?: string | null;
  org_phone?: string | null;
  org_email?: string | null;
  org_primary_color?: string | null;
  org_secondary_color?: string | null;
  org_watermark_url?: string | null;
  org_report_footer_text?: string | null;
  order_seq: number;
  firma_url: string | null;
  firma_name?: string | null;
  sello_url: string | null;
  signature_footer_text?: string | null;
  report_template?: string | null;
  departmentOrder: string[];
  items: PatientPortalOrderItem[];
}

/** Builds lab header/watermark/footer metadata for portal PDF reports, preferring order RPC values with brand fallback. */
export function buildPortalLabData(
  order: Pick<
    OrderWithItems,
    | "org_name"
    | "org_logo_url"
    | "org_address"
    | "org_phone"
    | "org_email"
    | "org_primary_color"
    | "org_secondary_color"
    | "org_watermark_url"
    | "org_report_footer_text"
  >,
  brand?: Partial<PublicOrgBrand> | null,
) {
  return {
    name: order.org_name || brand?.name || "Laboratorio",
    address: order.org_address ?? brand?.address ?? "",
    phone: order.org_phone ?? brand?.phone ?? "",
    email: order.org_email ?? brand?.email ?? "",
    logo: order.org_logo_url ?? brand?.logo_url ?? null,
    watermark: order.org_watermark_url ?? brand?.watermark_url ?? null,
    primary_color: order.org_primary_color || brand?.primary_color || "#0ea5e9",
    secondary_color: order.org_secondary_color || brand?.secondary_color || "#0ea5e9",
    report_footer_text: order.org_report_footer_text ?? brand?.report_footer_text ?? null,
  };
}

export function usePatientSession() {
  const [session, setSession] = useState<PatientSession | null>(null);

  const authenticate = async (dni: string, pin: string): Promise<{ success: boolean; locked?: boolean; error?: string }> => {
    try {
      // Use the SECURITY DEFINER RPC — no direct table access as anon.
      // Only returns data if both DNI and PIN match an existing order.
      const { data, error } = await supabase.rpc("portal_authenticate", {
        p_dni: dni.trim(),
        p_pin: pin.trim().toUpperCase(),
      });

      // The server refuses a document ID for an hour after 10 wrong PINs (S-03).
      if (error?.message?.includes("PORTAL_LOCKED")) {
        return {
          success: false,
          locked: true,
          error: "Por seguridad, este documento quedo bloqueado por una hora despues de varios intentos fallidos. Intenta mas tarde o contacta al laboratorio.",
        };
      }

      if (error || !data || (Array.isArray(data) && data.length === 0)) {
        return {
          success: false,
          error: "No se encontró ninguna orden con esos datos. Verifica tu cédula y PIN e intenta de nuevo.",
        };
      }

      const patient = Array.isArray(data) ? data[0] : data;

      setSession({
        patient_id: patient.patient_id,
        patient_info: {
          first_name:    patient.first_name,
          last_name:     patient.last_name,
          id_number:     patient.id_number,
          date_of_birth: patient.date_of_birth,
          gender:        patient.gender,
          phone:         patient.phone  ?? undefined,
          email:         patient.email  ?? undefined,
        },
      });

      return { success: true };
    } catch {
      return { success: false, error: "Ocurrió un error inesperado. Intenta de nuevo." };
    }
  };

  const logout = () => {
    setSession(null);
  };

  return { session, authenticate, logout };
}

export function usePatientOrders(patientId: string | null, pin: string | null) {
  return useQuery({
    queryKey: queryKeys.patientPortal.orders(patientId, pin),
    queryFn: async (): Promise<OrderWithItems[]> => {
      if (!patientId) return [];

      const { data, error } = await supabase.rpc("portal_get_patient_orders", {
        p_patient_id: patientId,
        p_pin: pin!.trim().toUpperCase()
      });

      if (error) throw error;
      if (!data || !Array.isArray(data)) return [];

      return data.map((row) => ({
        id:           row.order_id,
        created_at:   row.created_at,
        status:       row.status,
        total_amount: row.total_amount,
        access_pin:   row.access_pin,
        org_name:     row.org_name ?? "Laboratorio",
        org_logo_url: row.org_logo_url ?? undefined,
        org_address:  row.org_address ?? null,
        org_phone:    row.org_phone ?? null,
        org_email:    row.org_email ?? null,
        org_primary_color:      row.org_primary_color ?? null,
        org_secondary_color:    row.org_secondary_color ?? null,
        org_watermark_url:      row.org_watermark_url ?? null,
        org_report_footer_text: row.org_report_footer_text ?? null,
        order_seq:    row.order_seq,
        firma_url:    row.firma_url ?? null,
        firma_name:   row.firma_name ?? null,
        sello_url:    row.sello_url ?? null,
        signature_footer_text: row.signature_footer_text ?? null,
        report_template: row.report_template ?? "default",
        departmentOrder: Array.isArray(row.department_order)
          ? row.department_order.filter((item): item is string => typeof item === "string")
          : [],
        // items is a JSON array built by the RPC; its shape is order_items plus category/sort/template info.
        items:        Array.isArray(row.items) ? (row.items as unknown as PatientPortalOrderItem[]) : [],
      }));
    },
    enabled: !!patientId && !!pin,
  });
}
