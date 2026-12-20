import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import { Avatar, Bouncy, Button, Empty, HeroHeader, IconButton, Row, Sheet, T, tap, toast } from '../../../components/ui';
import { ExpensesTab } from '../../../components/event/ExpensesTab';
import { DashboardTab } from '../../../components/event/DashboardTab';
import { SettleTab } from '../../../components/event/SettleTab';
import { useEvent } from '../../../lib/store';
import { eventTotal, summarize } from '../../../lib/split';
import { formatMoney } from '../../../lib/money';
import { copy, inviteLink, shareInvite } from '../../../lib/share';
import { colors, fonts, gradients, radius, shadow } from '../../../lib/theme';

type Tab = 'expenses' | 'dashboard' | 'settle';
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'expenses', label: 'Gastos', icon: '🧾' },
  { id: 'dashboard', label: 'Painel', icon: '📊' },
  { id: 'settle', label: 'Acertos', icon: '🤝' },
];

export default function EventScreen() {
  const { code, created } = useLocalSearchParams<{ code: string; created?: string }>();
  const { data, loading, error, offline, meId, local: isLocal, refresh } = useEvent(code);
  const [tab, setTab] = useState<Tab>('expenses');
  const [shareOpen, setShareOpen] = useState(created === '1');
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  // keep data fresh while the screen is open (friends may be adding expenses)
  useFocusEffect(
    useCallback(() => {
      refresh();
      const id = setInterval(refresh, 20000);
      return () => clearInterval(id);
    }, [refresh]),
  );

  const summaries = useMemo(() => (data ? summarize(data) : []), [data]);
  const me = summaries.find((s) => s.participant.id === meId);
  const total = data ? eventTotal(data) : 0;

  const fab = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(fab, { toValue: 1, useNativeDriver: true, bounciness: 12, delay: 250 } as never).start();
  }, [fab]);

  if (!data) {
    return (
      <View style={{ flex: 1 }}>
        <HeroHeader onBack={() => router.back()}>
          <T variant="title" color="#fff">
            {loading ? 'Carregando…' : 'Ops!'}
          </T>
        </HeroHeader>
        {loading ? (
          <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 60 }} />
        ) : (
          <Empty emoji="😵" title={error ?? 'Não consegui abrir'} text="Confere sua internet e tenta de novo.">
            <Button title="Tentar de novo" variant="secondary" onPress={refresh} style={{ marginTop: 10 }} />
          </Empty>
        )}
      </View>
    );
  }

  const addExpense = () => {
    tap();
    router.push({ pathname: '/event/[code]/expense', params: { code: data.code } });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        stickyHeaderIndices={[1]}
        contentContainerStyle={{ paddingBottom: 130 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.primary}
            onRefresh={async () => {
              setRefreshing(true);
              await refresh();
              setRefreshing(false);
            }}
          />
        }
      >
        <HeroHeader
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          right={
            <Row gap={8}>
              <IconButton icon="👥" light onPress={() => router.push({ pathname: '/event/[code]/people', params: { code: data.code } })} label="Pessoas" />
              <IconButton icon="📤" light onPress={() => setShareOpen(true)} label="Convidar" />
            </Row>
          }
        >
          <Text style={styles.eventTitle} numberOfLines={2}>
            {data.emoji} {data.name}
          </Text>
          <Row style={{ marginTop: 4 }} gap={6}>
            <View style={styles.codePill}>
              <Text style={styles.codePillText}>#{data.code}</Text>
            </View>
            {offline ? (
              <View style={[styles.codePill, { backgroundColor: 'rgba(255,201,60,0.35)' }]}>
                <Text style={styles.codePillText}>📴 offline</Text>
              </View>
            ) : null}
          </Row>
          <Row style={{ marginTop: 16, alignItems: 'flex-end' }} gap={16}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>Total gasto</Text>
              <Text style={styles.heroTotal}>{formatMoney(total)}</Text>
            </View>
            {me ? (
              <View style={styles.balancePill}>
                <Text style={styles.heroLabel}>{me.balance > 0 ? 'Você recebe' : me.balance < 0 ? 'Você deve' : 'Seu saldo'}</Text>
                <Text style={[styles.balanceValue, { color: me.balance > 0 ? '#B8FFE6' : me.balance < 0 ? '#FFD3DE' : '#fff' }]}>
                  {me.balance === 0 ? 'Quite ✨' : formatMoney(Math.abs(me.balance))}
                </Text>
              </View>
            ) : null}
          </Row>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }} contentContainerStyle={{ paddingRight: 8 }}>
            {data.participants.map((p, i) => (
              <View key={p.id} style={{ marginLeft: i === 0 ? 0 : -8, borderRadius: 20, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)' }}>
                <Avatar emoji={p.emoji} color="#ffffff" size={34} />
              </View>
            ))}
          </ScrollView>
        </HeroHeader>

        <View style={styles.tabsWrap}>
          <View style={styles.tabs}>
            {TABS.map((t) => (
              <Bouncy
                key={t.id}
                onPress={() => {
                  tap();
                  setTab(t.id);
                }}
                style={[styles.tab, tab === t.id && styles.tabOn]}
              >
                <Text style={{ fontSize: 15 }}>{t.icon}</Text>
                <Text style={[styles.tabText, tab === t.id && { color: colors.primary }]}>{t.label}</Text>
              </Bouncy>
            ))}
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, paddingTop: 4 }}>
          {!meId ? (
            <Bouncy style={styles.whoBanner} onPress={() => router.push({ pathname: '/join', params: { c: data.code } })}>
              <Text style={{ fontSize: 22 }}>🙋</Text>
              <T style={{ flex: 1, fontFamily: fonts.bodyBold }}>Toque aqui e diga quem você é pra ver seu saldo</T>
            </Bouncy>
          ) : null}
          {tab === 'expenses' && <ExpensesTab event={data} meId={meId} />}
          {tab === 'dashboard' && <DashboardTab event={data} meId={meId} />}
          {tab === 'settle' && <SettleTab event={data} meId={meId} />}
        </View>
      </ScrollView>

      <Animated.View
        style={[
          styles.fabWrap,
          { bottom: insets.bottom + 22, transform: [{ scale: fab }], opacity: fab },
        ]}
      >
        <Bouncy onPress={addExpense} style={[styles.fabShadow]}>
          <LinearGradient colors={gradients.sunset} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fab}>
            <Text style={styles.fabPlus}>＋</Text>
            <Text style={styles.fabText}>Lançar gasto</Text>
          </LinearGradient>
        </Bouncy>
      </Animated.View>

      <Sheet visible={shareOpen} onClose={() => setShareOpen(false)} title={created === '1' ? 'Evento criado! 🎉' : 'Chamar a galera'}>
        <View style={{ gap: 14, alignItems: 'stretch' }}>
          <T variant="caption" style={{ textAlign: 'center' }}>
            Manda o link ou o código. Quem entrar vê todos os gastos e pode lançar também.
          </T>
          <View style={styles.codeBig}>
            <T variant="label">Código do evento</T>
            <Text style={styles.codeBigText}>{data.code}</Text>
          </View>
          {isLocal ? (
            <T variant="caption" color="#8A6100" style={{ textAlign: 'center' }}>
              📴 Este evento está salvo só neste celular, então o código não funciona em outros aparelhos.
            </T>
          ) : (
            <View style={{ alignSelf: 'center', padding: 12, backgroundColor: '#fff', borderRadius: radius.md }}>
              <QRCode value={inviteLink(data.code)} size={150} color={colors.ink} />
            </View>
          )}
          <Button title="Compartilhar convite" icon="📲" onPress={() => shareInvite(data.code, data.name, data.emoji)} />
          <Row>
            <Button
              title="Copiar código"
              small
              variant="secondary"
              style={{ flex: 1 }}
              onPress={async () => {
                await copy(data.code);
                toast('Código copiado');
              }}
            />
            <Button
              title="Copiar link"
              small
              variant="secondary"
              style={{ flex: 1 }}
              onPress={async () => {
                await copy(inviteLink(data.code));
                toast('Link copiado');
              }}
            />
          </Row>
          {me && !me.participant.pix ? (
            <Button
              title="Cadastrar minha chave Pix"
              small
              variant="ghost"
              onPress={() => {
                setShareOpen(false);
                router.push({ pathname: '/event/[code]/people', params: { code: data.code, edit: me.participant.id } });
              }}
            />
          ) : null}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  eventTitle: { fontFamily: fonts.displayBold, fontSize: 30, color: '#fff', letterSpacing: -0.3 },
  codePill: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  codePillText: { color: '#fff', fontFamily: fonts.bodyBlack, fontSize: 12.5, letterSpacing: 1 },
  heroLabel: { color: 'rgba(255,255,255,0.82)', fontFamily: fonts.bodyBold, fontSize: 13 },
  heroTotal: { color: '#fff', fontFamily: fonts.displayBold, fontSize: 36, letterSpacing: -0.5 },
  balancePill: { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'flex-end' },
  balanceValue: { fontFamily: fonts.displayBold, fontSize: 19 },
  tabsWrap: { backgroundColor: colors.bg, paddingHorizontal: 20, paddingVertical: 12 },
  tabs: { flexDirection: 'row', backgroundColor: '#E9E3FB', borderRadius: radius.md, padding: 4 },
  tab: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: radius.sm },
  tabOn: { backgroundColor: '#fff', ...shadow, shadowOpacity: 0.1, elevation: 3 },
  tabText: { fontFamily: fonts.bodyBlack, fontSize: 14, color: colors.inkSoft },
  whoBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFF6DD', padding: 14, borderRadius: radius.md, marginBottom: 14 },
  fabWrap: { position: 'absolute', alignSelf: 'center' },
  fabShadow: { borderRadius: 999, ...shadow, shadowColor: colors.pink, shadowOpacity: 0.4 },
  fab: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 16, paddingHorizontal: 26, borderRadius: 999 },
  fabPlus: { color: '#fff', fontSize: 22, fontFamily: fonts.bodyBlack },
  fabText: { color: '#fff', fontFamily: fonts.bodyBlack, fontSize: 17 },
  codeBig: { alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.md, paddingVertical: 14, borderWidth: 2, borderColor: colors.line, borderStyle: 'dashed' },
  codeBigText: { fontFamily: fonts.displayBold, fontSize: 40, letterSpacing: 6, color: colors.primary },
});
