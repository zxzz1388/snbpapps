import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useConsultation, ProgramStudi } from "@/lib/consultation-context";
import { getApiUrl } from "@/lib/query-client";

export default function UploadScreen() {
  const insets = useSafeAreaInsets();
  const { masterData, setMasterData } = useConsultation();
  const [uploading, setUploading] = useState(false);
  const [previewData, setPreviewData] = useState<ProgramStudi[]>([]);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;

  const pickAndUpload = async () => {
    try {
      setError("");
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "application/vnd.ms-excel",
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const file = result.assets[0];
      setFileName(file.name);
      setUploading(true);

      let base64Data = "";
      if (Platform.OS === "web") {
        const response = await globalThis.fetch(file.uri);
        const blob = await response.blob();
        base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            resolve(result.split(",")[1]);
          };
          reader.readAsDataURL(blob);
        });
      } else {
        const fileInfo = await FileSystem.getInfoAsync(file.uri);
        if (!fileInfo.exists) {
          throw new Error("File tidak ditemukan");
        }
        base64Data = await FileSystem.readAsStringAsync(file.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }

      if (!base64Data || base64Data.length === 0) {
        throw new Error("File kosong atau gagal dibaca");
      }

      const apiUrl = getApiUrl();
      const url = new URL("/api/upload-excel", apiUrl);

      const res = await globalThis.fetch(url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify({ data: base64Data, filename: file.name }),
      });

      if (!res.ok) {
        let errMsg = "Upload gagal";
        try {
          const errJson = await res.json();
          errMsg = errJson.error || errMsg;
        } catch {
          const errText = await res.text();
          errMsg = errText || errMsg;
        }
        throw new Error(errMsg);
      }

      const parsed = await res.json() as { data: ProgramStudi[] };
      if (!parsed.data || parsed.data.length === 0) {
        throw new Error("Tidak ada data yang berhasil diproses dari file");
      }
      setPreviewData(parsed.data);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      setError(e.message || "Gagal mengupload file");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setUploading(false);
    }
  };

  const saveData = () => {
    setMasterData(previewData);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (Platform.OS === "web") {
      router.back();
    } else {
      Alert.alert("Berhasil", `${previewData.length} data program studi tersimpan`, [
        { text: "OK", onPress: () => router.back() },
      ]);
    }
  };

  const clearData = () => {
    if (Platform.OS === "web") {
      setMasterData([]);
      setPreviewData([]);
      setFileName("");
    } else {
      Alert.alert("Hapus Data", "Hapus semua data master program studi?", [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: () => {
            setMasterData([]);
            setPreviewData([]);
            setFileName("");
          },
        },
      ]);
    }
  };

  const REQUIRED_COLS = [
    "PROGRAM STUDI", "UNIVERSITAS", "TINGKAT", "JURUSAN DI SEKOLAH",
    "DAYA TAMPUNG SEKARANG", "DAYA TAMPUNG SEBELUMNYA", "PEMINAT SEBELUMNYA", "NILAI", "PASSINGGRADE",
  ];

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Upload Data Master</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + webBottomInset + 20 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.infoCard}>
          <MaterialCommunityIcons name="information-outline" size={20} color={Colors.info} />
          <View style={{ flex: 1 }}>
            <Text style={styles.infoTitle}>Format Kolom Excel</Text>
            <Text style={styles.infoText}>{REQUIRED_COLS.join(", ")}</Text>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [styles.uploadArea, pressed && { opacity: 0.8 }, uploading && { opacity: 0.6 }]}
          onPress={pickAndUpload}
          disabled={uploading}
        >
          {uploading ? (
            <ActivityIndicator size="large" color={Colors.primary} />
          ) : (
            <>
              <View style={styles.uploadIcon}>
                <MaterialCommunityIcons name="file-excel-outline" size={40} color={Colors.success} />
              </View>
              <Text style={styles.uploadTitle}>
                {fileName || "Pilih File Excel"}
              </Text>
              <Text style={styles.uploadDesc}>
                Ketuk untuk memilih file .xlsx atau .xls
              </Text>
            </>
          )}
        </Pressable>

        {!!error && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color={Colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {previewData.length > 0 && (
          <>
            <View style={styles.previewHeader}>
              <Text style={styles.sectionTitle}>
                Preview Data ({previewData.length} baris)
              </Text>
              <View style={styles.previewActions}>
                <Pressable
                  style={({ pressed }) => [styles.actionBtn, styles.saveBtnSmall, pressed && { opacity: 0.8 }]}
                  onPress={saveData}
                >
                  <Ionicons name="checkmark" size={16} color={Colors.white} />
                  <Text style={styles.actionBtnText}>Simpan</Text>
                </Pressable>
              </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={true}>
              <View>
                <View style={styles.tableHeader}>
                  <Text style={[styles.tableCell, styles.tableCellHeader, { width: 50 }]}>No</Text>
                  <Text style={[styles.tableCell, styles.tableCellHeader, { width: 180 }]}>Program Studi</Text>
                  <Text style={[styles.tableCell, styles.tableCellHeader, { width: 180 }]}>Universitas</Text>
                  <Text style={[styles.tableCell, styles.tableCellHeader, { width: 80 }]}>Tingkat</Text>
                  <Text style={[styles.tableCell, styles.tableCellHeader, { width: 120 }]}>Jurusan</Text>
                  <Text style={[styles.tableCell, styles.tableCellHeader, { width: 80 }]}>DT Now</Text>
                  <Text style={[styles.tableCell, styles.tableCellHeader, { width: 80 }]}>DT Prev</Text>
                  <Text style={[styles.tableCell, styles.tableCellHeader, { width: 80 }]}>Peminat</Text>
                  <Text style={[styles.tableCell, styles.tableCellHeader, { width: 60 }]}>Nilai</Text>
                  <Text style={[styles.tableCell, styles.tableCellHeader, { width: 80 }]}>P.Grade</Text>
                </View>
                {previewData.slice(0, 50).map((item, idx) => (
                  <View key={item.id} style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}>
                    <Text style={[styles.tableCell, { width: 50 }]}>{idx + 1}</Text>
                    <Text style={[styles.tableCell, { width: 180 }]} numberOfLines={1}>{item.programStudi}</Text>
                    <Text style={[styles.tableCell, { width: 180 }]} numberOfLines={1}>{item.universitas}</Text>
                    <Text style={[styles.tableCell, { width: 80 }]}>{item.tingkat}</Text>
                    <Text style={[styles.tableCell, { width: 120 }]} numberOfLines={1}>{item.jurusanSekolah}</Text>
                    <Text style={[styles.tableCell, { width: 80 }]}>{item.dayaTampungSekarang}</Text>
                    <Text style={[styles.tableCell, { width: 80 }]}>{item.dayaTampungSebelumnya}</Text>
                    <Text style={[styles.tableCell, { width: 80 }]}>{item.peminatSebelumnya}</Text>
                    <Text style={[styles.tableCell, { width: 60 }]}>{item.nilai}</Text>
                    <Text style={[styles.tableCell, { width: 80 }]}>{item.passingGrade}</Text>
                  </View>
                ))}
                {previewData.length > 50 && (
                  <Text style={styles.moreText}>... dan {previewData.length - 50} data lainnya</Text>
                )}
              </View>
            </ScrollView>
          </>
        )}

        {masterData.length > 0 && previewData.length === 0 && (
          <View style={styles.currentData}>
            <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
            <Text style={styles.currentDataText}>
              {masterData.length} data program studi tersimpan
            </Text>
            <Pressable onPress={clearData} style={styles.clearBtn}>
              <Ionicons name="trash-outline" size={16} color={Colors.danger} />
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  scroll: { flex: 1 },
  scrollContent: { padding: 20 },
  infoCard: {
    flexDirection: "row",
    backgroundColor: Colors.infoLight,
    borderRadius: 12,
    padding: 14,
    gap: 10,
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.info,
    marginBottom: 4,
  },
  infoText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  uploadArea: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: "dashed",
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    minHeight: 160,
  },
  uploadIcon: {
    marginBottom: 12,
  },
  uploadTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginBottom: 4,
  },
  uploadDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dangerLight,
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.danger,
    flex: 1,
  },
  previewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  previewActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  saveBtnSmall: {
    backgroundColor: Colors.success,
  },
  actionBtnText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.white,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: Colors.primary,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  tableRow: {
    flexDirection: "row",
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  tableRowAlt: {
    backgroundColor: Colors.surfaceElevated,
  },
  tableCell: {
    paddingHorizontal: 8,
    paddingVertical: 10,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
  },
  tableCellHeader: {
    fontFamily: "Inter_600SemiBold",
    color: Colors.white,
    fontSize: 11,
  },
  moreText: {
    textAlign: "center",
    padding: 12,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
    backgroundColor: Colors.white,
  },
  currentData: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.successLight,
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  currentDataText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.success,
  },
  clearBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.white,
    justifyContent: "center",
    alignItems: "center",
  },
});
