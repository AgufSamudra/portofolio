export const avelenneLegalFacts = {
  portfolioContactEmail: "gufron@agufsamudra.my.id",
  officialSupportEmail: null as string | null,
  legalOperatorName: null as string | null,
  verifiedDataInventory: null as string | null,
  storageProvider: null as string | null,
  storageRegion: null as string | null,
  serviceProviders: null as string | null,
  dataHandlingRoles: null as string | null,
  retentionPeriod: null as string | null,
  deletionProcessingTime: null as string | null,
  deletionExceptions: null as string | null,
  whatsappDataScope: null as string | null,
  instagramDataScope: null as string | null,
  subscriptionTerms: null as string | null,
}

const missingFactLabels: Record<keyof typeof avelenneLegalFacts, string> = {
  portfolioContactEmail: "Kontak publik portofolio (belum disahkan sebagai kontak Avelenne)",
  officialSupportEmail: "Alamat kontak dukungan Avelenne yang resmi",
  legalOperatorName: "Nama resmi pihak yang mengoperasikan Avelenne",
  verifiedDataInventory: "Inventaris data yang benar-benar diproses per fitur",
  storageProvider: "Penyedia hosting atau penyimpanan data",
  storageRegion: "Lokasi penyimpanan data",
  serviceProviders: "Daftar penyedia layanan atau subprosesor yang menerima data",
  dataHandlingRoles: "Peran Avelenne dan klinik dalam pengelolaan data pelanggan atau pasien",
  retentionPeriod: "Masa retensi data",
  deletionProcessingTime: "Perkiraan waktu penanganan permintaan penghapusan",
  deletionExceptions: "Pengecualian penghapusan atau masa simpan yang diwajibkan",
  whatsappDataScope: "Cakupan data dan izin pada integrasi WhatsApp",
  instagramDataScope: "Cakupan data dan izin pada integrasi Instagram",
  subscriptionTerms: "Ketentuan langganan yang benar-benar berlaku",
}

export const avelenneLegalMissingFacts = Object.entries(avelenneLegalFacts)
  .filter(([, value]) => !value)
  .map(([key]) => missingFactLabels[key as keyof typeof avelenneLegalFacts])
