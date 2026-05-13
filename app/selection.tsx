import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  Platform,
  TextInput,
  Modal,
  FlatList,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "@/components/ScreenHeader";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useConsultation, JurusanSelection, ProgramStudi } from "@/lib/consultation-context";
import { UnivLogo } from "@/components/UnivLogo";

type PickerType = "ptn" | "prodi";
type JurusanFilter = "Semua" | "IPA" | "IPS";

interface PickerState {
  visible: boolean;
  type: PickerType;
  pilihanIdx: number;
}

function detectJurusanLabel(jurusanSekolah: string): "IPA" | "IPS" | "Campuran" | null {
  if (!jurusanSekolah) return null;
  const lower = jurusanSekolah.toLowerCase();
  // Check combined FIRST to avoid misclassifying "IPA/IPS"
  if ((lower.includes("ipa") && lower.includes("ips")) || lower.includes("campuran") || lower.includes("umum")) return "Campuran";
  if (lower.includes("ipa") || lower.includes("saintek")) return "IPA";
  if (lower.includes("ips") || lower.includes("soshum")) return "IPS";
  return null;
}

function isCrossJurusan(studentJurusan: string, prodiJurusan: string): boolean {
  if (!studentJurusan || !prodiJurusan) return false;
  const s = detectJurusanLabel(studentJurusan);
  const p = detectJurusanLabel(prodiJurusan);
  if (!s || !p || s === "Campuran" || p === "Campuran") return false;
  return s !== p;
}

function JurusanBadge({ label, size = "md" }: { label: "IPA" | "IPS" | "Campuran" | null; size?: "sm" | "md" }) {
  if (!label) return null;
  const colors = {
    IPA: { bg: "#DBEAFE", border: "#93C5FD", text: "#1D4ED8" },
    IPS: { bg: "#FEF3C7", border: "#FCD34D", text: "#92400E" },
    Campuran: { bg: "#F3E8FF", border: "#C4B5FD", text: "#6D28D9" },
  };
  const c = colors[label];
  const isSmall = size === "sm";
  return (
    <View style={{
      backgroundColor: c.bg,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: isSmall ? 4 : 6,
      paddingHorizontal: isSmall ? 6 : 8,
      paddingVertical: isSmall ? 1 : 3,
    }}>
      <Text style={{
        fontSize: isSmall ? 10 : 11,
        fontFamily: "Inter_700Bold",
        color: c.text,
        letterSpacing: 0.3,
      }}>{label}</Text>
    </View>
  );
}

export default function SelectionScreen() {
  const insets = useSafeAreaInsets();
  const { masterData, selections, setSelections, studentData } = useConsultation();
  const [picker, setPicker] = useState<PickerState>({ visible: false, type: "ptn", pilihanIdx: 0 });
  const [search, setSearch] = useState("");
  const [filterTingkat, setFilterTingkat] = useState("");
  const [filterJurusan, setFilterJurusan] = useState<JurusanFilter>("Semua");
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;

  const uniquePTN = useMemo(() => {
    const set = new Set<string>();
    masterData.forEach(d => set.add(d.universitas));
    return Array.from(set).sort();
  }, [masterData]);

  const tingkatOptions = useMemo(() => {
    const set = new Set<string>();
    masterData.forEach(d => { if (d.tingkat) set.add(d.tingkat); });
    return Array.from(set).sort();
  }, [masterData]);

  const getProdiForPTN = (ptn: string) => {
    return masterData.filter(d => {
      if (d.universitas !== ptn) return false;
      if (filterTingkat && d.tingkat !== filterTingkat) return false;
      return true;
    });
  };

  const openPicker = (pilihanIdx: number, type: PickerType) => {
    setSearch("");
    setFilterJurusan("Semua");
    setPicker({ visible: true, type, pilihanIdx });
  };

  const handleSelectPTN = (ptn: string) => {
    const newSelections: [JurusanSelection | null, JurusanSelection | null] = [...selections];
    newSelections[picker.pilihanIdx] = { universitas: ptn, programStudi: "" };
    setSelections(newSelections);
    setPicker(p => ({ ...p, visible: false }));
    Haptics.selectionAsync();
  };

  const handleSelectProdi = (prodi: ProgramStudi) => {
    const newSelections: [JurusanSelection | null, JurusanSelection | null] = [...selections];
    newSelections[picker.pilihanIdx] = {
      universitas: selections[picker.pilihanIdx]?.universitas || prodi.universitas,
      programStudi: prodi.programStudi,
      programStudiData: prodi,
    };
    setSelections(newSelections);
    setPicker(p => ({ ...p, visible: false }));
    Haptics.selectionAsync();
  };

  const clearSelection = (idx: number) => {
    const newSelections: [JurusanSelection | null, JurusanSelection | null] = [...selections];
    newSelections[idx] = null;
    setSelections(newSelections);
  };

  const filteredPTN = useMemo(() => {
    if (!search) return uniquePTN;
    const s = search.toLowerCase();
    return uniquePTN.filter(p => p.toLowerCase().includes(s));
  }, [uniquePTN, search]);

  const filteredProdi = useMemo(() => {
    const sel = selections[picker.pilihanIdx];
    if (!sel?.universitas) return [];
    let prodiList = getProdiForPTN(sel.universitas);

    if (filterJurusan !== "Semua") {
      prodiList = prodiList.filter(p => {
        const label = detectJurusanLabel(p.jurusanSekolah || "");
        if (filterJurusan === "IPA") return label === "IPA" || label === "Campuran";
        if (filterJurusan === "IPS") return label === "IPS" || label === "Campuran";
        return true;
      });
    }

    if (search) {
      const s = search.toLowerCase();
      prodiList = prodiList.filter(p => p.programStudi.toLowerCase().includes(s));
    }
    return prodiList;
  }, [selections, picker.pilihanIdx, search, masterData, filterTingkat, filterJurusan]);

  const canAnalyze = (selections[0]?.programStudi || selections[1]?.programStudi);

  const renderSelectionCard = (idx: number) => {
    const sel = selections[idx];
    const jurusanLabel = sel?.programStudiData?.jurusanSekolah
      ? detectJurusanLabel(sel.programStudiData.jurusanSekolah)
      : null;

    return (
      <View style={styles.selCard}>
        <View style={styles.selCardHeader}>
          <View style={styles.selCardTitleRow}>
            <View style={styles.pilihanBadge}>
              <Text style={styles.pilihanBadgeText}>{idx + 1}</Text>
            </View>
            <Text style={styles.selCardTitle}>Pilihan {idx + 1}</Text>
          </View>
          {sel && (
            <Pressable onPress={() => clearSelection(idx)} style={styles.clearBtn}>
              <Ionicons name="close-circle" size={22} color={Colors.textMuted} />
            </Pressable>
          )}
        </View>

        <Pressable
          style={[styles.dropdownBtn, sel?.universitas && styles.dropdownBtnFilled]}
          onPress={() => openPicker(idx, "ptn")}
        >
          {sel?.universitas ? (
            <UnivLogo name={sel.universitas} size={28} />
          ) : (
            <Ionicons name="business-outline" size={18} color={Colors.textMuted} />
          )}
          <Text style={[styles.dropdownText, sel?.universitas && styles.dropdownTextFilled]} numberOfLines={1}>
            {sel?.universitas || "Pilih Universitas / PTN"}
          </Text>
          <Ionicons name="chevron-down" size={16} color={Colors.textMuted} />
        </Pressable>

        <Pressable
          style={[styles.dropdownBtn, sel?.programStudi && styles.dropdownBtnFilled, !sel?.universitas && { opacity: 0.45 }]}
          onPress={() => sel?.universitas && openPicker(idx, "prodi")}
          disabled={!sel?.universitas}
        >
          <Ionicons name="school-outline" size={18} color={sel?.programStudi ? Colors.primary : Colors.textMuted} />
          <Text style={[styles.dropdownText, sel?.programStudi && styles.dropdownTextFilled]} numberOfLines={1}>
            {sel?.programStudi || "Pilih Program Studi"}
          </Text>
          {jurusanLabel && <JurusanBadge label={jurusanLabel} size="sm" />}
          <Ionicons name="chevron-down" size={16} color={Colors.textMuted} />
        </Pressable>

        {sel?.programStudiData && (() => {
          const isCross = isCrossJurusan(studentData.jurusanSekolah, sel.programStudiData?.jurusanSekolah || "");
          return isCross ? (
            <View style={styles.crossWarning}>
              <Ionicons name="warning" size={16} color="#92400E" />
              <View style={{ flex: 1 }}>
                <Text style={styles.crossWarningTitle}>Lintas Jurusan — Penalti -15%</Text>
                <Text style={styles.crossWarningDesc}>
                  Jurusan kamu ({detectJurusanLabel(studentData.jurusanSekolah) || studentData.jurusanSekolah}) berbeda dengan syarat prodi ini ({detectJurusanLabel(sel.programStudiData?.jurusanSekolah || "") || sel.programStudiData?.jurusanSekolah}). Peluang otomatis dikurangi 15%.
                </Text>
              </View>
            </View>
          ) : null;
        })()}

        {sel?.programStudiData && (
          <View style={styles.prodiInfo}>
            <View style={styles.prodiInfoTopRow}>
              <JurusanBadge label={jurusanLabel} size="md" />
              {sel.programStudiData.tingkat ? (
                <View style={styles.tingkatTag}>
                  <Text style={styles.tingkatTagText}>{sel.programStudiData.tingkat}</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.prodiInfoGrid}>
              <View style={styles.prodiInfoCell}>
                <Text style={styles.prodiInfoLabel}>Daya Tampung</Text>
                <Text style={styles.prodiInfoValue}>{sel.programStudiData.dayaTampungSekarang}</Text>
              </View>
              <View style={styles.prodiInfoCell}>
                <Text style={styles.prodiInfoLabel}>Peminat Lalu</Text>
                <Text style={styles.prodiInfoValue}>{sel.programStudiData.peminatSebelumnya}</Text>
              </View>
              <View style={styles.prodiInfoCell}>
                <Text style={styles.prodiInfoLabel}>Nilai Min</Text>
                <Text style={styles.prodiInfoValue}>{sel.programStudiData.nilai}</Text>
              </View>
              {sel.programStudiData.passingGrade > 0 && (
                <View style={styles.prodiInfoCell}>
                  <Text style={styles.prodiInfoLabel}>Passing Grade</Text>
                  <Text style={styles.prodiInfoValue}>{sel.programStudiData.passingGrade}</Text>
                </View>
              )}
            </View>
          </View>
        )}
      </View>
    );
  };

  const jurusanFilterTabs: JurusanFilter[] = ["Semua", "IPA", "IPS"];
  const tabColors: Record<JurusanFilter, { active: string; inactive: string; text: string; border: string }> = {
    Semua: { active: Colors.primary, inactive: Colors.primary + "12", text: Colors.white, border: Colors.primary },
    IPA: { active: "#1D4ED8", inactive: "#DBEAFE", text: "#1D4ED8", border: "#93C5FD" },
    IPS: { active: "#B45309", inactive: "#FEF3C7", text: "#92400E", border: "#FCD34D" },
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <ScreenHeader title="Pilih Jurusan" step="4/5" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + webBottomInset + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {masterData.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="alert-circle-outline" size={48} color={Colors.warning} />
            <Text style={styles.emptyTitle}>Data Master Belum Ada</Text>
            <Text style={styles.emptyDesc}>Upload data program studi terlebih dahulu melalui halaman Upload Data Master</Text>
            <Pressable
              style={({ pressed }) => [styles.uploadLink, pressed && { opacity: 0.8 }]}
              onPress={() => router.push("/upload")}
            >
              <Text style={styles.uploadLinkText}>Upload Sekarang</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {filterTingkat ? (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>Filter: {filterTingkat}</Text>
                <Pressable onPress={() => setFilterTingkat("")}>
                  <Ionicons name="close-circle" size={18} color={Colors.primary} />
                </Pressable>
              </View>
            ) : null}

            {tingkatOptions.length > 0 && !filterTingkat && (
              <View style={styles.filterRow}>
                <Text style={styles.filterLabel}>Jenjang:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.filterChips}>
                    {tingkatOptions.map(opt => (
                      <Pressable
                        key={opt}
                        style={styles.filterChip}
                        onPress={() => setFilterTingkat(opt)}
                      >
                        <Text style={styles.filterChipText}>{opt}</Text>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
              </View>
            )}

            {renderSelectionCard(0)}
            {renderSelectionCard(1)}
          </>
        )}
      </ScrollView>

      {masterData.length > 0 && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + webBottomInset + 12 }]}>
          <Pressable
            style={({ pressed }) => [styles.analyzeBtn, !canAnalyze && { opacity: 0.5 }, pressed && canAnalyze && { opacity: 0.9 }]}
            onPress={() => router.push("/analysis")}
            disabled={!canAnalyze}
          >
            <Ionicons name="analytics" size={20} color={Colors.white} />
            <Text style={styles.analyzeBtnText}>Analisis Peluang</Text>
          </Pressable>
        </View>
      )}

      <Modal visible={picker.visible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + webBottomInset + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {picker.type === "ptn" ? "Pilih Universitas" : "Pilih Program Studi"}
              </Text>
              <Pressable onPress={() => setPicker(p => ({ ...p, visible: false }))}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>

            {/* IPA / IPS filter tabs — only for prodi picker */}
            {picker.type === "prodi" && (
              <View style={styles.jurusanTabRow}>
                {jurusanFilterTabs.map(tab => {
                  const isActive = filterJurusan === tab;
                  const tc = tabColors[tab];
                  return (
                    <Pressable
                      key={tab}
                      style={[
                        styles.jurusanTab,
                        {
                          backgroundColor: isActive ? tc.active : tc.inactive,
                          borderColor: tc.border,
                        },
                      ]}
                      onPress={() => { setFilterJurusan(tab); Haptics.selectionAsync(); }}
                    >
                      <Text style={[
                        styles.jurusanTabText,
                        { color: isActive ? Colors.white : tc.text },
                      ]}>{tab}</Text>
                    </Pressable>
                  );
                })}
                <View style={{ flex: 1 }} />
                <Text style={styles.prodiCount}>
                  {filteredProdi.length} prodi
                </Text>
              </View>
            )}

            <View style={styles.searchBar}>
              <Ionicons name="search" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder={picker.type === "ptn" ? "Cari universitas..." : "Cari program studi..."}
                placeholderTextColor={Colors.textMuted}
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && (
                <Pressable onPress={() => setSearch("")}>
                  <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
                </Pressable>
              )}
            </View>

            <FlatList
              data={
                picker.type === "ptn"
                  ? filteredPTN.map(p => ({ id: p, label: p }))
                  : filteredProdi.map(p => ({ id: p.id, label: p.programStudi, data: p }))
              }
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <Pressable
                  style={({ pressed }) => [styles.pickerItem, pressed && { backgroundColor: Colors.background }]}
                  onPress={() => {
                    if (picker.type === "ptn") {
                      handleSelectPTN(item.label);
                    } else {
                      handleSelectProdi((item as any).data);
                    }
                  }}
                >
                  {picker.type === "ptn" ? (
                    <View style={styles.ptnRow}>
                      <UnivLogo name={item.label} size={36} />
                      <Text style={styles.pickerItemText}>{item.label}</Text>
                    </View>
                  ) : (
                    <View style={styles.prodiRow}>
                      {/* Jurusan color strip on the left */}
                      {(() => {
                        const d = (item as any).data as ProgramStudi;
                        const label = detectJurusanLabel(d.jurusanSekolah || "");
                        const stripColor = label === "IPA" ? "#1D4ED8" : label === "IPS" ? "#B45309" : label === "Campuran" ? "#7C3AED" : "#CBD5E1";
                        return (
                          <View style={[styles.prodiStrip, { backgroundColor: stripColor }]} />
                        );
                      })()}
                      <View style={styles.prodiItemBody}>
                        <View style={styles.prodiItemTop}>
                          <Text style={styles.pickerItemText} numberOfLines={2}>{item.label}</Text>
                          <View style={{ flexDirection: "row", gap: 4, alignItems: "center", flexShrink: 0 }}>
                            {(() => {
                              const d = (item as any).data as ProgramStudi;
                              const label = detectJurusanLabel(d.jurusanSekolah || "");
                              const cross = isCrossJurusan(studentData.jurusanSekolah, d.jurusanSekolah || "");
                              return (
                                <>
                                  <JurusanBadge label={label} size="sm" />
                                  {cross && (
                                    <View style={styles.crossIconBadge}>
                                      <Ionicons name="warning" size={10} color="#92400E" />
                                      <Text style={styles.crossIconText}>-15%</Text>
                                    </View>
                                  )}
                                </>
                              );
                            })()}
                          </View>
                        </View>
                        {(item as any).data && (
                          <View style={styles.prodiMetaRow}>
                            <View style={styles.metaChip}>
                              <Ionicons name="people-outline" size={10} color={Colors.textMuted} />
                              <Text style={styles.metaChipText}>{(item as any).data.dayaTampungSekarang} kursi</Text>
                            </View>
                            <View style={styles.metaChip}>
                              <Ionicons name="trending-up-outline" size={10} color={Colors.textMuted} />
                              <Text style={styles.metaChipText}>{(item as any).data.peminatSebelumnya} peminat</Text>
                            </View>
                            <View style={styles.metaChip}>
                              <Ionicons name="star-outline" size={10} color={Colors.textMuted} />
                              <Text style={styles.metaChipText}>Min {(item as any).data.nilai}</Text>
                            </View>
                          </View>
                        )}
                      </View>
                    </View>
                  )}
                </Pressable>
              )}
              ListEmptyComponent={
                <View style={styles.emptyList}>
                  <Ionicons name="search-outline" size={36} color={Colors.borderLight} />
                  <Text style={styles.emptyListText}>Tidak ada program studi ditemukan</Text>
                  {filterJurusan !== "Semua" && (
                    <Text style={styles.emptyListSub}>Coba ganti filter ke "Semua"</Text>
                  )}
                </View>
              }
              scrollEnabled={true}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  scrollContent: { padding: 20 },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: Colors.textSecondary },
  emptyDesc: { fontSize: 13, fontFamily: "Inter_400Regular", color: Colors.textMuted, textAlign: "center", paddingHorizontal: 20 },
  uploadLink: { backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10, marginTop: 8 },
  uploadLinkText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: Colors.white },
  filterRow: { flexDirection: "row", alignItems: "center", marginBottom: 16, gap: 8 },
  filterLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.textSecondary },
  filterChips: { flexDirection: "row", gap: 6 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: Colors.primary + "12", borderWidth: 1, borderColor: Colors.primary + "30" },
  filterChipText: { fontSize: 12, fontFamily: "Inter_500Medium", color: Colors.primary },
  filterBadge: {
    flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: Colors.primary + "12",
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, marginBottom: 16, alignSelf: "flex-start",
  },
  filterBadgeText: { fontSize: 13, fontFamily: "Inter_500Medium", color: Colors.primary },

  // Selection card
  selCard: {
    backgroundColor: Colors.white, borderRadius: 16, padding: 16, marginBottom: 16,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  selCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  selCardTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  pilihanBadge: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  pilihanBadgeText: { fontSize: 13, fontFamily: "Inter_700Bold", color: Colors.white },
  selCardTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: Colors.text },
  clearBtn: { padding: 2 },
  dropdownBtn: {
    flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: Colors.background,
    borderRadius: 10, borderWidth: 1, borderColor: Colors.border, paddingVertical: 11, paddingHorizontal: 14, marginBottom: 8,
  },
  dropdownBtnFilled: { borderColor: Colors.primary + "40", backgroundColor: Colors.primary + "06" },
  dropdownText: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textMuted },
  dropdownTextFilled: { color: Colors.text, fontFamily: "Inter_500Medium" },

  // Prodi info card
  prodiInfo: { backgroundColor: Colors.accentSoft, borderRadius: 10, padding: 12, marginTop: 4, gap: 8 },
  prodiInfoTopRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  tingkatTag: { backgroundColor: Colors.primary + "15", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: Colors.primary + "30" },
  tingkatTagText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: Colors.primary },
  prodiInfoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  prodiInfoCell: { flex: 1, minWidth: 80, backgroundColor: Colors.white, borderRadius: 8, padding: 8, alignItems: "center" },
  prodiInfoLabel: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.textSecondary, marginBottom: 2 },
  prodiInfoValue: { fontSize: 14, fontFamily: "Inter_700Bold", color: Colors.primary },

  // Bottom bar
  bottomBar: {
    position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: Colors.white,
    borderTopWidth: 1, borderTopColor: Colors.borderLight, paddingHorizontal: 20, paddingTop: 12,
  },
  analyzeBtn: {
    flexDirection: "row", backgroundColor: Colors.primary, borderRadius: 12,
    paddingVertical: 16, alignItems: "center", justifyContent: "center", gap: 8,
  },
  analyzeBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: Colors.white },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: "flex-end" },
  modalContent: { backgroundColor: Colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "85%" },
  modalHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: Colors.borderLight,
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: Colors.text },

  // IPA/IPS tabs
  jurusanTabRow: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4,
  },
  jurusanTab: {
    paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1.5,
  },
  jurusanTabText: { fontSize: 13, fontFamily: "Inter_700Bold" },
  prodiCount: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textMuted },

  // Search
  searchBar: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.background,
    borderRadius: 10, margin: 12, paddingHorizontal: 12, gap: 8,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.text },

  // PTN picker item
  pickerItem: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  ptnRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  pickerItemText: { fontSize: 14, fontFamily: "Inter_500Medium", color: Colors.text, flex: 1 },

  // Prodi picker item
  prodiRow: { flexDirection: "row", alignItems: "stretch" },
  prodiStrip: { width: 4, borderRadius: 2, marginRight: 12, flexShrink: 0 },
  prodiItemBody: { flex: 1, gap: 6 },
  prodiItemTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  prodiMetaRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  metaChip: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: Colors.background, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  metaChipText: { fontSize: 10, fontFamily: "Inter_400Regular", color: Colors.textMuted },

  emptyList: { padding: 40, alignItems: "center", gap: 8 },
  emptyListText: { fontSize: 14, fontFamily: "Inter_400Regular", color: Colors.textMuted },
  emptyListSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: Colors.textMuted },

  // Cross-jurusan warning
  crossWarning: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    backgroundColor: "#FEF3C7", borderWidth: 1.5, borderColor: "#FCD34D",
    borderRadius: 10, padding: 10, marginBottom: 8,
  },
  crossWarningTitle: { fontSize: 12, fontFamily: "Inter_700Bold", color: "#92400E", marginBottom: 2 },
  crossWarningDesc: { fontSize: 11, fontFamily: "Inter_400Regular", color: "#78350F", lineHeight: 16 },
  crossIconBadge: {
    flexDirection: "row", alignItems: "center", gap: 2,
    backgroundColor: "#FEF3C7", borderWidth: 1, borderColor: "#FCD34D",
    borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2,
  },
  crossIconText: { fontSize: 9, fontFamily: "Inter_700Bold", color: "#92400E" },
});
