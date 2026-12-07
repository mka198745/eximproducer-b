export function formatDate(value: number | Date, includeTime = false) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export function formatDateTime(value: number | Date) {
  return formatDate(value, true);
}

export const verificationStatusLabels: Record<string, string> = {
  draft: "Taslak",
  submitted: "Başvuru Tamamlandı",
  missing_documents: "Belge Eksik",
  in_review: "İncelemede",
  revision_requested: "Revizyon İstendi",
  audit_pending: "Denetim Bekliyor",
  approved: "Onaylandı",
  conditionally_approved: "Koşullu Onaylandı",
  rejected: "Reddedildi",
  suspended: "Askıya Alındı",
};

export const roleLabels: Record<string, string> = {
  manufacturer_owner: "Firma Sahibi",
  sales_manager: "Satış Yöneticisi",
  production_manager: "Üretim Yöneticisi",
  quality_manager: "Kalite Yöneticisi",
  warehouse_manager: "Depo Yöneticisi",
  logistics_coordinator: "Lojistik Koordinatörü",
  finance_manager: "Finans Yöneticisi",
  document_controller: "Doküman Sorumlusu",
  employee: "Çalışan",
};

export const auditActionLabels: Record<string, string> = {
  "manufacturer.registered": "Üretici hesabı oluşturuldu",
  "auth.login_succeeded": "Başarılı giriş",
  "auth.logout": "Oturum kapatıldı",
  "organization.profile_updated": "Firma profili güncellendi",
  "organization.invitation_created": "Kullanıcı daveti oluşturuldu",
  "organization.invitation_revoked": "Kullanıcı daveti iptal edildi",
  "organization.invitation_accepted": "Kullanıcı daveti kabul edildi",
  "organization.membership_updated": "Kullanıcı üyeliği güncellendi",
};