import { ScrollView, StyleSheet, View } from 'react-native';

import { AuthHeader } from '@/components/auth';
import { ClubDirectory } from '@/components/club/club-directory';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';

export default function ClubTabScreen() {
  const colors = useTheme();
  const { user } = useAuth();

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <AuthHeader variant="brand" title="THÀNH VIÊN" subtitle="Danh bạ câu lạc bộ CSE FC HCMUT" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <ClubDirectory admin={user?.role === 'ADMIN'} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    padding: Spacing.screen,
    width: '100%',
    maxWidth: MaxContentWidth + Spacing.screen * 2,
    alignSelf: 'center',
  },
});
