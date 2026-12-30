// Learning together: the family's streak goes on if anybody in it learned that day.
// It shows who has learned today, never who hasn't.

import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useGamificationHydration } from '@/src/features/gamification/hooks/useGamificationSync';
import { useFamily, type FamilyView } from '@/src/features/family/hooks/useFamily';
import { FAMILY_ENABLED, familyErrorMessage } from '@/src/features/family/lib/api';
import { shareText } from '@/src/features/share/share';
import { Lantern } from '@/src/shared/components/Lantern';
import { bnNumber } from '@/src/shared/lib/bengali';
import { localDateStr } from '@/src/shared/lib/date';
import { colors, fonts, STATUS_BAR_OFFSET } from '@/src/shared/lib/theme';

export default function FamilyRoute() {
  return FAMILY_ENABLED ? <FamilyScreen /> : <Redirect href="/" />;
}

function FamilyScreen() {
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code?: string }>();
  // An invitation opens this page directly, without the tabs that normally load the streak
  useGamificationHydration();
  const { family, status, enter, leave, refresh } = useFamily();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Pressable
        onPress={() => router.dismissTo('/')}
        style={styles.back}
        accessibilityRole="button"
        accessibilityLabel="হোমে ফিরে যান"
      >
        <Ionicons name="arrow-back" size={22} color={colors.midnight[600]} />
      </Pressable>
      {family ? (
        <Joined family={family} onLeave={leave} />
      ) : status === 'none' ? (
        <Enter invitedTo={code} onEnter={enter} />
      ) : status === 'offline' ? (
        <View style={styles.center}>
          <Text style={styles.body}>{familyErrorMessage(null)}</Text>
          <Button label="আবার চেষ্টা করুন" onPress={refresh} />
        </View>
      ) : (
        <ActivityIndicator style={styles.center} color={colors.sakina[600]} />
      )}
    </ScrollView>
  );
}

function Enter({ invitedTo, onEnter }: { invitedTo?: string; onEnter: (name: string, code?: string) => Promise<void> }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState(invitedTo ?? '');
  const [joining, setJoining] = useState(!!invitedTo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = name.trim() !== '' && (!joining || code.trim() !== '');

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await onEnter(name, joining ? code : undefined);
    } catch (err) {
      setError(familyErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <View>
      <Text style={styles.title}>পরিবারের সঙ্গে শিখুন</Text>
      <Text style={styles.body}>দিনে একজন শিখলেই পরিবারের বাতি জ্বলে থাকে। কেউ একদিন না পারলে অন্যজন এগিয়ে নেবেন।</Text>

      <Text style={styles.label}>আপনার নাম</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        maxLength={30}
        placeholder="যেমন: আম্মু"
        placeholderTextColor={colors.midnight[300]}
        accessibilityLabel="আপনার নাম"
      />
      {joining && (
        <>
          <Text style={styles.label}>পরিবারের কোড</Text>
          <TextInput
            style={[styles.input, styles.codeInput]}
            value={code}
            onChangeText={setCode}
            maxLength={12}
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel="পরিবারের কোড"
          />
        </>
      )}
      {error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
      <Button label={joining ? 'যোগ দিন' : 'নতুন পরিবার শুরু করুন'} onPress={submit} disabled={!ready || busy} />
      <Pressable style={styles.link} onPress={() => setJoining(!joining)} accessibilityRole="button">
        <Text style={styles.linkText}>{joining ? 'নতুন পরিবার শুরু করতে চাই' : 'আমার কাছে একটি কোড আছে'}</Text>
      </Pressable>
      <Text style={styles.privacy}>পরিবারের সবাই শুধু আপনার দেওয়া নাম দেখবেন, আর আজ শিখেছেন কি না। আর কিছু পাঠানো হয় না।</Text>
    </View>
  );
}

function Joined({ family, onLeave }: { family: FamilyView; onLeave: () => Promise<void> }) {
  const { code, streak, members, learnedToday } = family;
  const [notice, setNotice] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const today = localDateStr();

  const invite = async () => {
    try {
      const result = await shareText(
        `আসুন, একসঙ্গে প্রতিদিন একটু করে কুরআন বুঝি। পরিবারের কোড: ${code}`,
        `https://sirat.bd/family?code=${code}`
      );
      if (result === 'copied') setNotice('আমন্ত্রণ কপি হয়েছে। এখন যাকে খুশি পাঠিয়ে দিন।');
    } catch {
      setNotice(`কোডটি পাঠিয়ে দিন: ${code}`);
    }
  };

  const confirmLeave = async () => {
    try {
      await onLeave();
    } catch (err) {
      setNotice(familyErrorMessage(err));
      setLeaving(false);
    }
  };

  return (
    <View>
      <View style={styles.hero}>
        <Lantern size={120} level={streak === 0 ? 1 : Math.min(10, streak + 3)} />
        <Text style={styles.title}>{streak > 0 ? `পরিবার টানা ${bnNumber(streak)} দিন` : 'আজ বাতিটি জ্বালান'}</Text>
        <Text style={[styles.body, styles.centered]}>
          {learnedToday.length > 0
            ? `আজ শিখেছেন: ${learnedToday.join(', ')}`
            : 'আজ একজন একটি পাঠ শেষ করলেই পরিবারের বাতি জ্বলবে।'}
        </Text>
      </View>

      <View style={styles.card}>
        {members.map((member, i) => (
          <View key={i} style={styles.member}>
            <Text style={styles.memberName}>{member.name}{member.isMe && ' (আপনি)'}</Text>
            {member.lastDay !== null && member.lastDay >= today && (
              <Ionicons name="checkmark-circle" size={24} color={colors.sakina[500]} accessibilityLabel="আজ শিখেছেন" />
            )}
          </View>
        ))}
      </View>

      <Button label="পরিবারের কাউকে ডাকুন" onPress={invite} />
      <Text style={[styles.body, styles.centered]}>কোড: <Text style={styles.code}>{code}</Text></Text>
      {notice && <Text style={[styles.body, styles.centered]} accessibilityLiveRegion="polite">{notice}</Text>}

      {leaving ? (
        <View style={styles.leaving}>
          <Text style={[styles.body, styles.centered]}>পরিবার থেকে বের হবেন? আপনার নিজের অগ্রগতি থাকবে।</Text>
          <View style={styles.row}>
            <Pressable style={styles.link} onPress={confirmLeave} accessibilityRole="button">
              <Text style={styles.linkText}>হ্যাঁ, বের হব</Text>
            </Pressable>
            <Pressable style={styles.link} onPress={() => setLeaving(false)} accessibilityRole="button">
              <Text style={styles.linkText}>না, থাকব</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable style={styles.link} onPress={() => setLeaving(true)} accessibilityRole="button">
          <Text style={[styles.linkText, styles.quiet]}>পরিবার থেকে বের হন</Text>
        </Pressable>
      )}
    </View>
  );
}

function Button({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.dim]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.nur[50] },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingTop: STATUS_BAR_OFFSET, paddingBottom: 32 },
  center: { marginTop: 80 },
  centered: { textAlign: 'center' },
  back: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.nur[100],
    marginBottom: 12,
  },
  hero: { alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 26, lineHeight: 40, fontFamily: fonts.bengaliBold, color: colors.midnight[800] },
  body: { fontSize: 16, lineHeight: 26, fontFamily: fonts.bengali, color: colors.midnight[500] },
  label: { fontSize: 15, lineHeight: 24, fontFamily: fonts.bengaliBold, color: colors.midnight[700], marginTop: 18, marginBottom: 6 },
  input: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.nur[200],
    backgroundColor: colors.white,
    fontSize: 17,
    fontFamily: fonts.bengali,
    color: colors.midnight[800],
  },
  codeInput: { letterSpacing: 3 },
  error: { fontSize: 15, lineHeight: 24, fontFamily: fonts.bengaliMedium, color: colors.nur[700], marginTop: 12 },
  button: { backgroundColor: colors.sakina[700], borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 20, marginBottom: 12 },
  buttonText: { fontSize: 17, lineHeight: 26, fontFamily: fonts.bengaliBold, color: colors.white },
  dim: { opacity: 0.5 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  linkText: { fontSize: 16, lineHeight: 25, fontFamily: fonts.bengaliMedium, color: colors.sakina[700] },
  quiet: { color: colors.midnight[400] },
  privacy: { fontSize: 14, lineHeight: 22, fontFamily: fonts.bengali, color: colors.midnight[400], textAlign: 'center', marginTop: 12 },
  card: { backgroundColor: colors.white, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 4 },
  member: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52 },
  memberName: { flex: 1, fontSize: 17, lineHeight: 26, fontFamily: fonts.bengaliMedium, color: colors.midnight[700] },
  code: { fontFamily: fonts.bengaliBold, color: colors.midnight[800], letterSpacing: 2 },
  leaving: { marginTop: 16 },
  row: { flexDirection: 'row', justifyContent: 'center' },
});
