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
import * as FileSystem from "expo-file-system/legacy";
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
        const response = await fetch(file.uri);
        const blob = await response.blob();

        base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = reader.result as string;
            resolve(res.split(",")[1]);
          };
          reader.readAsDataURL(blob);
        });
      } else {
        const fileInfo = await FileSystem.getInfoAsync(file.uri);
        if (!fileInfo.exists) throw new Error("File tidak ditemukan");

        base64Data = await FileSystem.readAsStringAsync(file.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }

      const apiUrl = getApiUrl();
      const url = new URL("/api/upload-excel", apiUrl);

      const res = await fetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: base64Data,
          filename: file.name,
        }),
      });

      if (!res.ok) throw new Error("Upload gagal");

      const parsed = await res.json();
      setPreviewData(parsed.data);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      setError(e.message || "Upload gagal");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setUploading(false);
    }
  };

  const saveData = () => {
    setMasterData(previewData);
    Alert.alert("Berhasil", `${previewData.length} data tersimpan`);
    router.back();
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} />
        </Pressable>
        <Text style={styles.headerTitle}>Upload Data Master</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <Pressable style={styles.uploadArea} onPress={pickAndUpload}>
          {uploading ? (
            <ActivityIndicator />
          ) : (
            <>
              <MaterialCommunityIcons
                name="file-excel-outline"
                size={40}
                color="green"
              />
              <Text style={{ marginTop: 10 }}>
                {fileName || "Pilih File Excel"}
              </Text>
            </>
          )}
        </Pressable>

        {!!error && <Text style={{ color: "red" }}>{error}</Text>}

        {previewData.length > 0 && (
          <Pressable style={styles.saveBtn} onPress={saveData}>
            <Text style={{ color: "white" }}>Simpan Data</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F8FA" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: "white",
  },
  headerTitle: { fontSize: 16, fontWeight: "600" },
  uploadArea: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderRadius: 12,
    padding: 40,
    alignItems: "center",
    backgroundColor: "white",
  },
  saveBtn: {
    backgroundColor: "green",
    padding: 14,
    borderRadius: 8,
    marginTop: 20,
    alignItems: "center",
  },
});