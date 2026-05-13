import React, { useMemo } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  Platform,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import Colors from "@/constants/colors";
import { useConsultation, AnalysisResult, JurusanSelection, GradeEntry, Achievement } from "@/lib/consultation-context";
import { UnivLogo } from "@/components/UnivLogo";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ATTIN_LOGO_BASE64 } from "@/lib/logo-base64";

const CROSS_JURUSAN_PENALTY = 15;

function detectJurusanGroup(jurusan: string): "ipa" | "ips" | "campuran" {
  const lower = jurusan.toLowerCase();
  // Check combined/campuran FIRST to avoid misclassifying "IPA/IPS"
  if ((lower.includes("ipa") && lower.includes("ips")) || lower.includes("campuran") || lower.includes("umum")) return "campuran";
  if (lower.includes("ipa") || lower.includes("saintek")) return "ipa";
  if (lower.includes("ips") || lower.includes("soshum")) return "ips";
  return "campuran";
}

function isCrossJurusan(studentJurusan: string, prodiJurusan: string): boolean {
  if (!studentJurusan || !prodiJurusan) return false;
  const studentGroup = detectJurusanGroup(studentJurusan);
  const prodiGroup = detectJurusanGroup(prodiJurusan);
  if (studentGroup === "campuran" || prodiGroup === "campuran") return false;
  return studentGroup !== prodiGroup;
}

function calculateChance(
  selection: JurusanSelection,
  avgGrade: number,
  achievements: Achievement[],
  akreditasi: string,
  studentJurusan: string,
): AnalysisResult {
  const data = selection.programStudiData;
  if (!data) {
    return {
      pilihan: 0,
      universitas: selection.universitas,
      programStudi: selection.programStudi,
      peluang: "Rendah",
      persentase: 0,
      crossJurusan: false,
      details: { nilaiScore: 0, dayaTampungScore: 0, peminatScore: 0, prestasiScore: 0, akreditasiScore: 0, crossJurusanPenalty: 0 },
    };
  }

  let nilaiScore = 0;
  if (data.nilai > 0) {
    const ratio = avgGrade / data.nilai;
    if (ratio >= 1.1) nilaiScore = 30;
    else if (ratio >= 1.0) nilaiScore = 25;
    else if (ratio >= 0.95) nilaiScore = 20;
    else if (ratio >= 0.9) nilaiScore = 15;
    else if (ratio >= 0.85) nilaiScore = 10;
    else nilaiScore = 5;
  } else {
    nilaiScore = avgGrade >= 85 ? 25 : avgGrade >= 80 ? 20 : avgGrade >= 75 ? 15 : 10;
  }

  let dayaTampungScore = 0;
  const dtNow = data.dayaTampungSekarang;
  const dtPrev = data.dayaTampungSebelumnya;
  if (dtNow > 0) {
    if (dtNow >= dtPrev) dayaTampungScore = 15;
    else if (dtNow >= dtPrev * 0.8) dayaTampungScore = 12;
    else dayaTampungScore = 8;
  } else {
    dayaTampungScore = 10;
  }

  let peminatScore = 0;
  const peminat = data.peminatSebelumnya;
  if (dtNow > 0 && peminat > 0) {
    const rasio = peminat / dtNow;
    if (rasio <= 2) peminatScore = 20;
    else if (rasio <= 4) peminatScore = 15;
    else if (rasio <= 6) peminatScore = 10;
    else if (rasio <= 10) peminatScore = 7;
    else peminatScore = 4;
  } else {
    peminatScore = 10;
  }

  let prestasiScore = 0;
  achievements.forEach(a => {
    let base = 0;
    if (a.tingkat === "Internasional") base = 10;
    else if (a.tingkat === "Nasional") base = 7;
    else if (a.tingkat === "Provinsi") base = 5;
    else base = 3;

    if (a.juara === "Juara 1") base *= 1;
    else if (a.juara === "Juara 2") base *= 0.8;
    else base *= 0.6;

    prestasiScore += base;
  });
  prestasiScore = Math.min(prestasiScore, 20);

  let akreditasiScore = 0;
  if (akreditasi === "A") akreditasiScore = 15;
  else if (akreditasi === "B") akreditasiScore = 10;
  else akreditasiScore = 5;

  const crossJurusanFlag = isCrossJurusan(studentJurusan, data.jurusanSekolah || "");
  const crossJurusanPenalty = crossJurusanFlag ? CROSS_JURUSAN_PENALTY : 0;

  const totalScore = nilaiScore + dayaTampungScore + peminatScore + prestasiScore + akreditasiScore;
  const maxScore = 100;
  const basePercentage = Math.round((totalScore / maxScore) * 100);
  const percentage = Math.min(Math.max(basePercentage - crossJurusanPenalty, 0), 99);

  let category = "Rendah";
  if (percentage >= 70) category = "Tinggi";
  else if (percentage >= 45) category = "Sedang";

  return {
    pilihan: 0,
    universitas: selection.universitas,
    programStudi: selection.programStudi,
    peluang: category,
    persentase: percentage,
    crossJurusan: crossJurusanFlag,
    details: {
      nilaiScore,
      dayaTampungScore,
      peminatScore,
      prestasiScore,
      akreditasiScore,
      crossJurusanPenalty,
    },
  };
}

function PeluangBadge({ peluang, persentase }: { peluang: string; persentase: number }) {
  const color = peluang === "Tinggi" ? Colors.success : peluang === "Sedang" ? Colors.warning : Colors.danger;
  const bgColor = peluang === "Tinggi" ? Colors.successLight : peluang === "Sedang" ? Colors.warningLight : Colors.dangerLight;

  return (
    <View style={[bStyles.container, { backgroundColor: bgColor }]}>
      <Text style={[bStyles.percentage, { color }]}>{persentase}%</Text>
      <Text style={[bStyles.label, { color }]}>{peluang}</Text>
    </View>
  );
}

const bStyles = StyleSheet.create({
  container: { alignItems: "center", borderRadius: 12, padding: 16, minWidth: 80 },
  percentage: { fontSize: 28, fontFamily: "Inter_700Bold" },
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginTop: 2 },
});

export default function AnalysisScreen() {
  const insets = useSafeAreaInsets();
  const { selections, averageGrade, achievements, studentData, grades, resetConsultation } = useConsultation();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;

  const results = useMemo(() => {
    const res: (AnalysisResult | null)[] = [null, null];
    selections.forEach((sel, idx) => {
      if (sel?.programStudi && sel.programStudiData) {
        const r = calculateChance(sel, averageGrade, achievements, studentData.akreditasi, studentData.jurusanSekolah);
        r.pilihan = idx + 1;
        res[idx] = r;
      }
    });
    return res;
  }, [selections, averageGrade, achievements, studentData.akreditasi, studentData.jurusanSekolah]);

  const hasResults = results[0] || results[1];

  const getRowAvg = (g: GradeEntry) => {
    const vals = [g.semester1, g.semester2, g.semester3, g.semester4, g.semester5].filter(v => v > 0);
    if (vals.length === 0) return 0;
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
  };

  // ── PDF / Print HTML Generator ─────────────────────────────────────────────
  const generateHTML = () => {
    const tanggalCetak = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    const noDokumen = "ATT/SNBP/" + new Date().getFullYear() + "/" + String(Date.now()).slice(-6);

    const gradesRows = grades.map((g, i) => (
      "<tr style=\"background:" + (i % 2 === 0 ? "#F8FAFC" : "#FFFFFF") + ";\">" +
      "<td style=\"text-align:center;\">" + (i + 1) + "</td>" +
      "<td>" + g.mataPelajaran + "</td>" +
      "<td style=\"text-align:center;\">" + (g.semester1 || "-") + "</td>" +
      "<td style=\"text-align:center;\">" + (g.semester2 || "-") + "</td>" +
      "<td style=\"text-align:center;\">" + (g.semester3 || "-") + "</td>" +
      "<td style=\"text-align:center;\">" + (g.semester4 || "-") + "</td>" +
      "<td style=\"text-align:center;\">" + (g.semester5 || "-") + "</td>" +
      "<td style=\"text-align:center;font-weight:700;color:#1B4965;\">" + getRowAvg(g) + "</td>" +
      "</tr>"
    )).join("");

    const achievementsRows = achievements.length > 0
      ? achievements.map((a, i) => (
          "<tr style=\"background:" + (i % 2 === 0 ? "#F8FAFC" : "#FFFFFF") + ";\">" +
          "<td style=\"text-align:center;\">" + (i + 1) + "</td>" +
          "<td>" + a.namaPrestasi + "</td>" +
          "<td style=\"text-align:center;\">" + a.tingkat + "</td>" +
          "<td style=\"text-align:center;\">" + a.juara + "</td>" +
          "</tr>"
        )).join("")
      : "<tr><td colspan=\"4\" style=\"text-align:center;color:#9CA3AF;font-style:italic;padding:12px;\">Tidak ada prestasi yang dicatat</td></tr>";

    const analysisRows = results.map((r) => {
      if (!r) return "";
      const pc = r.peluang === "Tinggi" ? "#059669" : r.peluang === "Sedang" ? "#D97706" : "#DC2626";
      const pb = r.peluang === "Tinggi" ? "#ECFDF5" : r.peluang === "Sedang" ? "#FFFBEB" : "#FEF2F2";
      const totalSkor = r.details.nilaiScore + r.details.dayaTampungScore + r.details.peminatScore + r.details.prestasiScore + r.details.akreditasiScore;
      const progressBar = "<div style=\"background:#E5E7EB;border-radius:3px;height:6px;width:100%;margin-top:5px;\"><div style=\"background:" + pc + ";border-radius:3px;height:6px;width:" + r.persentase + "%;\"></div></div>";
      const crossNote = r.crossJurusan ? "<div style=\"font-size:9px;color:#DC2626;margin-top:2px;\">&#9888; Lintas jurusan (-" + r.details.crossJurusanPenalty + "%)</div>" : "";
      return (
        "<tr>" +
        "<td style=\"text-align:center;font-weight:700;color:#1B4965;font-size:13px;\">Pilihan " + r.pilihan + "</td>" +
        "<td><div style=\"font-weight:700;font-size:12px;color:#111827;\">" + r.programStudi + "</div><div style=\"font-size:10px;color:#6B7280;margin-top:2px;\">" + r.universitas + "</div></td>" +
        "<td style=\"text-align:center;\">" +
          "<div style=\"background:" + pb + ";border:1.5px solid " + pc + ";border-radius:20px;padding:5px 10px;display:inline-block;\">" +
            "<span style=\"font-weight:700;font-size:16px;color:" + pc + ";\">" + r.persentase + "%</span><br>" +
            "<span style=\"font-size:10px;color:" + pc + ";font-weight:600;\">" + r.peluang + "</span>" +
          "</div>" +
          crossNote +
        "</td>" +
        "<td>" +
          "<table style=\"width:100%;border:none;margin:0;\">" +
            "<tr><td style=\"border:none;padding:2px 0;font-size:10px;color:#374151;\">Nilai Rapor</td><td style=\"border:none;padding:2px 0;font-size:10px;text-align:right;color:#1B4965;font-weight:600;\">" + r.details.nilaiScore + "/30</td></tr>" +
            "<tr><td style=\"border:none;padding:2px 0;font-size:10px;color:#374151;\">Daya Tampung</td><td style=\"border:none;padding:2px 0;font-size:10px;text-align:right;color:#1B4965;font-weight:600;\">" + r.details.dayaTampungScore + "/15</td></tr>" +
            "<tr><td style=\"border:none;padding:2px 0;font-size:10px;color:#374151;\">Rasio Peminat</td><td style=\"border:none;padding:2px 0;font-size:10px;text-align:right;color:#1B4965;font-weight:600;\">" + r.details.peminatScore + "/20</td></tr>" +
            "<tr><td style=\"border:none;padding:2px 0;font-size:10px;color:#374151;\">Prestasi</td><td style=\"border:none;padding:2px 0;font-size:10px;text-align:right;color:#1B4965;font-weight:600;\">" + r.details.prestasiScore + "/20</td></tr>" +
            "<tr><td style=\"border:none;padding:2px 0;font-size:10px;color:#374151;\">Akreditasi</td><td style=\"border:none;padding:2px 0;font-size:10px;text-align:right;color:#1B4965;font-weight:600;\">" + r.details.akreditasiScore + "/15</td></tr>" +
            "<tr style=\"border-top:1px solid #E5E7EB;\"><td style=\"border:none;padding:3px 0 0 0;font-size:10px;font-weight:700;color:#111827;\">Total Skor</td><td style=\"border:none;padding:3px 0 0 0;font-size:10px;text-align:right;font-weight:700;color:#1B4965;\">" + totalSkor + "/100</td></tr>" +
          "</table>" +
          progressBar +
        "</td>" +
        "</tr>"
      );
    }).join("");

    const strategyRows = results.map((r) => {
      if (!r) return "";
      const strat = r.peluang === "Tinggi"
        ? "Pertahankan prestasi akademik. Jaga nilai rapor semester 5 tetap tinggi atau meningkat. Pastikan tidak ada penurunan signifikan pada mata pelajaran utama."
        : r.peluang === "Sedang"
        ? "Tingkatkan nilai rapor jika masih memungkinkan. Tambah kegiatan lomba atau olimpiade sains untuk meningkatkan skor prestasi dan daya saing."
        : "Pertimbangkan program studi dengan rasio peminat lebih rendah, atau tingkatkan nilai rapor dan prestasi secara signifikan sebelum pendaftaran.";
      const pc = r.peluang === "Tinggi" ? "#059669" : r.peluang === "Sedang" ? "#D97706" : "#DC2626";
      return (
        "<tr>" +
        "<td style=\"text-align:center;font-weight:700;color:#1B4965;\">Pilihan " + r.pilihan + "</td>" +
        "<td><div style=\"font-weight:600;font-size:11px;\">" + r.programStudi + "</div><div style=\"font-size:10px;color:#6B7280;margin-top:2px;\">" + r.universitas + "</div></td>" +
        "<td style=\"text-align:center;font-weight:700;color:" + pc + ";\">" + r.peluang + "<br><span style=\"font-size:10px;\">(" + r.persentase + "%)</span></td>" +
        "<td style=\"font-size:10.5px;line-height:1.55;\">" + strat + "</td>" +
        "</tr>"
      );
    }).join("");

    const noteLines = [1, 2].map(n =>
      "<div style=\"border-bottom:1px solid #CBD5E1;height:22px;padding-top:4px;font-size:9px;color:#9CA3AF;\">" + n + ".&nbsp;</div>"
    ).join("");

    return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Laporan Konsultasi SNBP - Bimbel Attin</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  @page { margin: 8mm 10mm 10mm 10mm; size: A4; }
  body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1F2937; font-size: 8.5px; line-height: 1.38; background: #fff; }

  /* HEADER */
  .doc-header { background: linear-gradient(135deg, #0A2E45 0%, #1B4965 55%, #2878A0 100%); color: #fff; padding: 11px 14px 10px; margin-bottom: 9px; display: flex; align-items: center; gap: 12px; border-radius: 0 0 8px 8px; position: relative; }
  .header-logo { width: 52px; height: 52px; border-radius: 50%; object-fit: cover; border: 2.5px solid rgba(255,255,255,0.30); flex-shrink: 0; }
  .header-body { flex: 1; }
  .header-tagline { font-size: 7px; letter-spacing: 2px; text-transform: uppercase; color: rgba(255,255,255,0.65); margin-bottom: 2px; }
  .header-name { font-size: 17px; font-weight: 900; letter-spacing: 0.3px; line-height: 1.1; }
  .header-desc { font-size: 8px; color: rgba(255,255,255,0.80); margin-top: 3px; }
  .header-meta { text-align: right; font-size: 8px; color: rgba(255,255,255,0.65); line-height: 1.8; padding-right: 2px; }
  .header-meta strong { color: #fff; font-size: 8.5px; display: block; }
  .doc-number-badge { display: inline-block; background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.25); border-radius: 3px; padding: 1px 7px; font-size: 7.5px; letter-spacing: 0.5px; color: #fff; margin-top: 2px; }
  .rahasia-stamp { position: absolute; top: 9px; right: 12px; background: #DC2626; color: #fff; font-size: 9.5px; font-weight: 900; letter-spacing: 2.5px; padding: 3px 11px; border-radius: 4px; border: 1.5px solid rgba(255,255,255,0.4); text-transform: uppercase; }

  /* SECTION TITLE */
  .section-title { font-size: 8.5px; font-weight: 800; color: #fff; background: #1B4965; padding: 4px 10px; border-radius: 4px; margin: 7px 0 4px; text-transform: uppercase; letter-spacing: 0.4px; display: flex; align-items: center; gap: 4px; }

  /* IDENTITY CARD */
  .id-card { background: linear-gradient(to right, #F0F7FC, #EBF4FA); border: 1.5px solid #B8D9ED; border-radius: 7px; padding: 8px 12px; margin-bottom: 7px; display: flex; gap: 14px; }
  .id-col { flex: 1; }
  .id-row { display: flex; margin-bottom: 3px; }
  .id-lbl { font-size: 8px; color: #6B7280; width: 90px; flex-shrink: 0; }
  .id-sep { color: #9CA3AF; margin-right: 5px; }
  .id-val { font-size: 9px; font-weight: 700; color: #111827; }
  .avg-chip { background: #1B4965; color: #fff; border-radius: 7px; padding: 4px 9px; text-align: center; }
  .avg-chip-num { font-size: 16px; font-weight: 900; }
  .avg-chip-lbl { font-size: 7px; color: rgba(255,255,255,0.75); }

  /* TABLES */
  table { width: 100%; border-collapse: collapse; margin-bottom: 0; }
  th { background: #1B4965; color: #fff; padding: 4px 6px; font-size: 8px; font-weight: 700; text-align: left; letter-spacing: 0.2px; }
  td { border: 1px solid #E5E7EB; padding: 3px 6px; font-size: 8.5px; vertical-align: middle; }
  .analysis-table td { vertical-align: middle; }

  /* SIGNATURE SECTION */
  .sig-wrapper { margin-top: 9px; border-top: 1.5px solid #1B4965; padding-top: 7px; page-break-inside: avoid; }
  .sig-heading { font-size: 8.5px; font-weight: 800; color: #1B4965; text-align: center; text-transform: uppercase; letter-spacing: 0.7px; margin-bottom: 7px; }
  .sig-row { display: flex; gap: 10px; }
  .sig-box { flex: 1; border: 1.5px solid #CBD5E1; border-radius: 6px; padding: 7px 10px 7px; text-align: center; background: #F8FAFC; }
  .sig-box-title { font-size: 8px; font-weight: 800; color: #1B4965; text-transform: uppercase; letter-spacing: 0.4px; }
  .sig-box-role { font-size: 7px; color: #6B7280; margin-top: 1px; margin-bottom: 5px; }
  .sig-box-city { font-size: 7.5px; color: #374151; margin-bottom: 34px; }
  .sig-stamp { width: 38px; height: 38px; border: 1.5px dashed #CBD5E1; border-radius: 50%; margin: 0 auto 4px; display: flex; align-items: center; justify-content: center; background: #EFF6FF; }
  .sig-stamp-text { font-size: 6px; color: #93C5FD; text-align: center; line-height: 1.3; }
  .sig-line { border-top: 1.5px solid #374151; padding-top: 3px; font-size: 8.5px; font-weight: 700; color: #111827; }
  .sig-line-sub { font-size: 7px; color: #6B7280; margin-top: 1px; }

  /* CONFIDENTIAL STRIP */
  .confidential { background: #FEF2F2; border: 1px solid #FECACA; border-radius: 4px; padding: 3px 10px; font-size: 7.5px; color: #DC2626; font-weight: 700; letter-spacing: 1px; text-align: center; margin: 7px 0 0; }

  /* FOOTER */
  .doc-footer { margin-top: 7px; border-top: 1px solid #E5E7EB; padding-top: 5px; display: flex; justify-content: space-between; align-items: flex-start; }
  .footer-left { font-size: 7px; color: #9CA3AF; line-height: 1.6; }
  .footer-badge { display: inline-block; background: #1B4965; color: #fff; font-size: 6.5px; font-weight: 700; padding: 1px 6px; border-radius: 3px; letter-spacing: 0.4px; margin-bottom: 1px; }
  .footer-right { font-size: 7px; color: #9CA3AF; text-align: right; line-height: 1.6; }
</style>
</head>
<body>

<!-- ═══ HEADER ══════════════════════════════════════════════════════ -->
<div class="doc-header">
  <img class="header-logo" src="${ATTIN_LOGO_BASE64}" />
  <div class="header-body">
    <div class="header-tagline">Lembaga Bimbingan Belajar</div>
    <div class="header-name">BIMBEL ATTIN</div>
    <div class="header-desc">Laporan Analisis Peluang Penerimaan Mahasiswa Baru</div>
    <div class="header-desc" style="margin-top:1px;">Seleksi Nasional Berdasarkan Prestasi (SNBP) &bull; Tahun ${new Date().getFullYear()}</div>
  </div>
  <div class="header-meta">
    <span>Nomor Dokumen</span>
    <strong>${noDokumen}</strong>
    <span style="margin-top:3px;display:block;">Tanggal Cetak</span>
    <strong>${tanggalCetak}</strong>
    <span class="doc-number-badge">DOKUMEN RESMI</span>
  </div>
  <div class="rahasia-stamp">&#128274; RAHASIA</div>
</div>

<!-- ═══ IDENTITAS SISWA ════════════════════════════════════════════ -->
<div class="section-title">&#9998;&nbsp; Identitas Siswa</div>
<div class="id-card">
  <div class="id-col">
    <div class="id-row">
      <span class="id-lbl">Nama Lengkap</span><span class="id-sep">:</span>
      <span class="id-val">${studentData.nama || "-"}</span>
    </div>
    <div class="id-row">
      <span class="id-lbl">Asal Sekolah</span><span class="id-sep">:</span>
      <span class="id-val">${studentData.asalSekolah || "-"}</span>
    </div>
    <div class="id-row">
      <span class="id-lbl">Jurusan</span><span class="id-sep">:</span>
      <span class="id-val">${studentData.jurusanSekolah || "-"}</span>
    </div>
  </div>
  <div class="id-col">
    <div class="id-row">
      <span class="id-lbl">Akreditasi Sekolah</span><span class="id-sep">:</span>
      <span class="id-val">${studentData.akreditasi || "-"}</span>
    </div>
    <div class="id-row">
      <span class="id-lbl">Tipe Sekolah</span><span class="id-sep">:</span>
      <span class="id-val">${studentData.tipeSekolah || "-"}</span>
    </div>
  </div>
  <div style="flex-shrink:0;align-self:center;">
    <div class="avg-chip">
      <div class="avg-chip-num">${averageGrade.toFixed(2)}</div>
      <div class="avg-chip-lbl">RATA-RATA RAPOR</div>
    </div>
  </div>
</div>

<!-- ═══ NILAI RAPOR ════════════════════════════════════════════════ -->
<div class="section-title">&#128218;&nbsp; Rekap Nilai Rapor Semester 1 &ndash; 5</div>
<table>
  <thead>
    <tr>
      <th style="width:4%;text-align:center;">No</th>
      <th style="width:32%;">Mata Pelajaran</th>
      <th style="width:9%;text-align:center;">Sem 1</th>
      <th style="width:9%;text-align:center;">Sem 2</th>
      <th style="width:9%;text-align:center;">Sem 3</th>
      <th style="width:9%;text-align:center;">Sem 4</th>
      <th style="width:9%;text-align:center;">Sem 5</th>
      <th style="width:11%;text-align:center;background:#0A2E45;">Rata-rata</th>
    </tr>
  </thead>
  <tbody>
    ${gradesRows || "<tr><td colspan=\"8\" style=\"text-align:center;color:#9CA3AF;padding:8px;font-style:italic;\">Belum ada data nilai</td></tr>"}
  </tbody>
</table>

<!-- ═══ PRESTASI ═══════════════════════════════════════════════════ -->
<div class="section-title">&#127942;&nbsp; Prestasi &amp; Penghargaan</div>
<table>
  <thead>
    <tr>
      <th style="width:5%;text-align:center;">No</th>
      <th style="width:52%;">Nama Prestasi / Kompetisi</th>
      <th style="width:22%;text-align:center;">Tingkat</th>
      <th style="width:21%;text-align:center;">Peringkat</th>
    </tr>
  </thead>
  <tbody>${achievementsRows}</tbody>
</table>

<!-- ═══ ANALISIS PELUANG ═══════════════════════════════════════════ -->
<div class="section-title">&#128200;&nbsp; Analisis Peluang Penerimaan SNBP</div>
<table class="analysis-table">
  <thead>
    <tr>
      <th style="width:8%;text-align:center;">Pilihan</th>
      <th style="width:26%;">Program Studi &amp; Universitas</th>
      <th style="width:14%;text-align:center;">Peluang</th>
      <th style="width:52%;">Rincian Skor Penilaian</th>
    </tr>
  </thead>
  <tbody>
    ${analysisRows || "<tr><td colspan=\"4\" style=\"text-align:center;color:#9CA3AF;padding:8px;font-style:italic;\">Belum ada pilihan jurusan</td></tr>"}
  </tbody>
</table>

<!-- ═══ STRATEGI ════════════════════════════════════════════════════ -->
<div class="section-title">&#128221;&nbsp; Rekomendasi Strategi</div>
<table>
  <thead>
    <tr>
      <th style="width:8%;text-align:center;">Pilihan</th>
      <th style="width:28%;">Program Studi</th>
      <th style="width:12%;text-align:center;">Kategori</th>
      <th style="width:52%;">Rekomendasi Tindakan</th>
    </tr>
  </thead>
  <tbody>
    ${strategyRows || "<tr><td colspan=\"4\" style=\"text-align:center;color:#9CA3AF;padding:8px;\">Belum ada pilihan</td></tr>"}
  </tbody>
</table>

<!-- ═══ CATATAN KONSELOR ════════════════════════════════════════════ -->
<div class="section-title">&#128172;&nbsp; Catatan &amp; Arahan Konselor</div>
<div style="border:1.5px solid #CBD5E1;border-radius:6px;padding:6px 12px 4px;background:#FAFBFC;">
  ${noteLines}
</div>

<!-- ═══ TANDA TANGAN ════════════════════════════════════════════════ -->
<div class="sig-wrapper">
  <div class="sig-heading">Lembar Persetujuan &amp; Pengesahan Konsultasi</div>
  <div class="sig-row">

    <div class="sig-box">
      <div class="sig-box-title">Siswa / Wali Murid</div>
      <div class="sig-box-role">Menyatakan data yang tercantum adalah benar</div>
      <div class="sig-box-city">....................., ${tanggalCetak}</div>
      <div class="sig-line">
        ${studentData.nama ? studentData.nama : ".................................."}
        <div class="sig-line-sub">Nama Terang &amp; Tanda Tangan</div>
      </div>
    </div>

    <div class="sig-box">
      <div class="sig-box-title">Konselor Bimbel Attin</div>
      <div class="sig-box-role">Telah melakukan sesi konsultasi &amp; verifikasi data</div>
      <div class="sig-box-city">....................., ${tanggalCetak}</div>
      <div class="sig-stamp"><div class="sig-stamp-text">Stempel<br>Bimbel<br>Attin</div></div>
      <div class="sig-line">
        ..................................
        <div class="sig-line-sub">Nama Terang &amp; Tanda Tangan</div>
      </div>
    </div>

    <div class="sig-box">
      <div class="sig-box-title">Kepala Bimbel Attin</div>
      <div class="sig-box-role">Mengetahui &amp; menyetujui hasil konsultasi</div>
      <div class="sig-box-city">....................., ${tanggalCetak}</div>
      <div class="sig-stamp"><div class="sig-stamp-text">Stempel<br>Resmi</div></div>
      <div class="sig-line">
        ..................................
        <div class="sig-line-sub">Nama Terang &amp; Tanda Tangan</div>
      </div>
    </div>

  </div>
</div>

<div class="confidential">&#128274;&nbsp; RAHASIA &mdash; DOKUMEN INI HANYA UNTUK KEPERLUAN KONSULTASI INTERNAL BIMBEL ATTIN</div>

<!-- ═══ FOOTER ══════════════════════════════════════════════════════ -->
<div class="doc-footer">
  <div class="footer-left">
    <span class="footer-badge">BIMBEL ATTIN</span><br>
    Konsultasi Jurusan SNBP &bull; No. Dokumen: ${noDokumen}<br>
    Dicetak: ${tanggalCetak} &bull; Berlaku untuk seleksi SNBP Tahun ${new Date().getFullYear()}
  </div>
  <div class="footer-right">
    Hasil analisis merupakan estimasi berdasarkan data yang diberikan.<br>
    Keputusan akhir sepenuhnya ditentukan oleh panitia resmi SNBP.<br>
    &copy; ${new Date().getFullYear()} Bimbel Attin. Hak cipta dilindungi.
  </div>
</div>

</body>
</html>`;
  };

  const handlePrint = async () => {
    if (Platform.OS === "web") {
      // On web: use browser's print dialog
      try {
        const w = window.open("", "_blank");
        if (w) {
          w.document.write(generateHTML());
          w.document.close();
          w.focus();
          w.print();
        }
      } catch (e) {
        console.error("Print error:", e);
      }
      return;
    }
    // On native: generate PDF then open share sheet (includes Print option)
    try {
      const { uri } = await Print.printToFileAsync({ html: generateHTML() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Print / Bagikan Hasil" });
      } else {
        Alert.alert("PDF Siap", `File tersimpan di: ${uri}`);
      }
    } catch (e: any) {
      const msg: string = e?.message ?? String(e);
      if (!msg.includes("did not complete") && !msg.includes("cancelled") && !msg.includes("canceled")) {
        Alert.alert("Gagal", "Tidak dapat membuka print. Coba Export PDF.");
      }
    }
  };

  const handleExportPDF = async () => {
    try {
      const { uri } = await Print.printToFileAsync({ html: generateHTML() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Simpan / Bagikan PDF" });
      } else {
        if (Platform.OS !== "web") {
          Alert.alert("PDF Tersimpan", `File tersimpan di: ${uri}`);
        }
      }
    } catch (e: any) {
      const msg: string = e?.message ?? String(e);
      if (!msg.includes("did not complete") && !msg.includes("cancelled") && !msg.includes("canceled")) {
        console.error("Export PDF error:", e);
        Alert.alert("Gagal", "Tidak dapat membuat PDF. Silakan coba lagi.");
      }
    }
  };

  const renderScoreBar = (label: string, score: number, max: number, color: string) => {
    const pct = max > 0 ? (score / max) * 100 : 0;
    return (
      <View style={styles.scoreRow}>
        <Text style={styles.scoreLabel}>{label}</Text>
        <View style={styles.scoreBarBg}>
          <View style={[styles.scoreBarFill, { width: `${pct}%` as any, backgroundColor: color }]} />
        </View>
        <Text style={styles.scoreValue}>{score}/{max}</Text>
      </View>
    );
  };

  const handleNewConsultation = () => {
    const doReset = () => {
      resetConsultation();
      router.replace("/student");
    };
    if (Platform.OS === "web") {
      doReset();
    } else {
      Alert.alert(
        "Konsultasi Baru",
        "Semua data konsultasi akan direset. Data master Excel tetap tersimpan. Lanjutkan?",
        [
          { text: "Batal", style: "cancel" },
          { text: "Ya, Mulai Baru", style: "destructive", onPress: doReset },
        ]
      );
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <ScreenHeader title="Analisis Peluang" step="5/5" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + webBottomInset + 160 }]}
        showsVerticalScrollIndicator={false}
      >
        {!hasResults ? (
          <View style={styles.emptyState}>
            <Ionicons name="analytics-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>Belum Ada Analisis</Text>
            <Text style={styles.emptyDesc}>Pilih minimal satu jurusan SNBP terlebih dahulu</Text>
            <Pressable
              style={({ pressed }) => [styles.goBtn, pressed && { opacity: 0.8 }]}
              onPress={() => router.push("/selection")}
            >
              <Text style={styles.goBtnText}>Pilih Jurusan</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.studentSummary}>
              <Ionicons name="person-circle-outline" size={32} color={Colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.studentName}>{studentData.nama || "Siswa"}</Text>
                <Text style={styles.studentSchool}>{studentData.asalSekolah} | {studentData.tipeSekolah} - {studentData.jurusanSekolah}</Text>
              </View>
              <View style={styles.avgBadge}>
                <Text style={styles.avgBadgeValue}>{averageGrade.toFixed(1)}</Text>
                <Text style={styles.avgBadgeLabel}>Rata-rata</Text>
              </View>
            </View>

            {results.map((r, idx) => {
              if (!r) return null;
              return (
                <View key={idx} style={styles.resultCard}>
                  <View style={styles.resultHeader}>
                    <UnivLogo name={r.universitas} size={44} />
                    <View style={styles.resultInfo}>
                      <Text style={styles.resultPilihan}>Pilihan {r.pilihan}</Text>
                      <Text style={styles.resultProdi} numberOfLines={2}>{r.programStudi}</Text>
                      <Text style={styles.resultPTN} numberOfLines={1}>{r.universitas}</Text>
                    </View>
                    <PeluangBadge peluang={r.peluang} persentase={r.persentase} />
                  </View>

                  <View style={styles.scoresSection}>
                    {renderScoreBar("Nilai Rapor", r.details.nilaiScore, 30, Colors.primary)}
                    {renderScoreBar("Daya Tampung", r.details.dayaTampungScore, 15, Colors.secondary)}
                    {renderScoreBar("Rasio Peminat", r.details.peminatScore, 20, Colors.info)}
                    {renderScoreBar("Prestasi", r.details.prestasiScore, 20, Colors.warning)}
                    {renderScoreBar("Akreditasi", r.details.akreditasiScore, 15, Colors.success)}
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      {hasResults && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + webBottomInset + 12 }]}>
          <Pressable
            style={({ pressed }) => [styles.newConsultBtn, pressed && { opacity: 0.9 }]}
            onPress={handleNewConsultation}
          >
            <Ionicons name="refresh-outline" size={18} color={Colors.white} />
            <Text style={styles.newConsultBtnText}>Konsultasi Baru</Text>
          </Pressable>
          <View style={styles.exportRow}>
            <Pressable
              style={({ pressed }) => [styles.exportBtn, styles.printBtn, pressed && { opacity: 0.9 }]}
              onPress={handlePrint}
            >
              <Feather name="printer" size={18} color={Colors.primary} />
              <Text style={styles.printBtnText}>Print</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.exportBtn, styles.pdfBtn, pressed && { opacity: 0.9 }]}
              onPress={handleExportPDF}
            >
              <Feather name="download" size={18} color={Colors.white} />
              <Text style={styles.pdfBtnText}>Export PDF</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 14, backgroundColor: Colors.white,
    borderBottomWidth: 1, borderBottomColor: Colors.borderLight,
  },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: "center", alignItems: "center" },
  headerTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: Colors.text },
  stepBadge: { backgroundColor: Colors.primary + "15", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  stepText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: Colors.primary },
  scroll: { flex: 1 },
  scrollContent: { padding: 20 },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: Colors.textSecondary },
  emptyDesc: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textMuted, textAlign: "center" },
  goBtn: { backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10, marginTop: 8 },
  goBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.white },
  studentSummary: {
    flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.white,
    borderRadius: 14, padding: 16, marginBottom: 16,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  studentName: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: Colors.text },
  studentSchool: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textMuted, marginTop: 2 },
  avgBadge: { alignItems: "center", backgroundColor: Colors.primary + "10", borderRadius: 10, padding: 8 },
  avgBadgeValue: { fontSize: 18, fontFamily: "Inter_700Bold", color: Colors.primary },
  avgBadgeLabel: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  resultCard: {
    backgroundColor: Colors.white, borderRadius: 16, padding: 20, marginBottom: 16,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 3,
  },
  resultHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 20 },
  resultInfo: { flex: 1 },
  resultPilihan: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.textMuted, marginBottom: 2 },
  resultProdi: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.text, marginBottom: 2 },
  resultPTN: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  scoresSection: { gap: 10 },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  scoreLabel: { width: 90, fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textSecondary },
  scoreBarBg: { flex: 1, height: 8, backgroundColor: Colors.borderLight, borderRadius: 4, overflow: "hidden" },
  scoreBarFill: { height: "100%", borderRadius: 4 },
  scoreValue: { width: 40, fontSize: 11, fontFamily: "Inter_600SemiBold", color: Colors.text, textAlign: "right" },
  bottomBar: {
    position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: Colors.white,
    borderTopWidth: 1, borderTopColor: Colors.borderLight, paddingHorizontal: 20, paddingTop: 12,
    flexDirection: "column", gap: 8,
  },
  newConsultBtn: {
    flexDirection: "row", backgroundColor: Colors.secondary, borderRadius: 12, paddingVertical: 13,
    alignItems: "center", justifyContent: "center", gap: 8,
  },
  newConsultBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.white },
  exportRow: { flexDirection: "row", gap: 10 },
  exportBtn: {
    flex: 1, flexDirection: "row", borderRadius: 12, paddingVertical: 13,
    alignItems: "center", justifyContent: "center", gap: 8,
  },
  printBtn: { backgroundColor: Colors.primary + "12", borderWidth: 1, borderColor: Colors.primary + "30" },
  printBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.primary },
  pdfBtn: { backgroundColor: Colors.primary },
  pdfBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.white },
});
