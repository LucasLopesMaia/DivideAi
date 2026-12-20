import { useCallback, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Bouncy, Button, Card, Empty, HeroHeader, IconButton, Row, T, toast } from '../components/ui';
import { reloadMyEvents, useMyEvents, setMe } from '../lib/store';
import { createDemoEvent } from '../lib/demo';
import { removeMyEvent, deleteLocalEvent, getSnapshot } from '../lib/storage';
import { colors, fonts, gradients, radius, shadow } from '../lib/theme';
import { eventTotal, summarize } from '../lib/split';
import { formatMoney } from '../lib/money';
import type { EventData, MyEvent } from '../lib/types';

export default function Home() {
  const events = useMyEvents();
  const [snapshots, setSnapshots] = useState<Record<string, EventData | null>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const loadSnapshots = useCallback(async () => {
    await reloadMyEvents();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSnapshots();
    }, [loadSnapshots]),
  );

  // load cached copies so the cards can show totals and balances
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all(events.map(async (e) => [e.code, await getSnapshot(e.code)] as const)).then((pairs) => {
        if (alive) setSnapshots(Object.fromEntries(pairs));
      });
      return () => {
        alive = false;
      };
    }, [events]),
  );

  const openDemo = async () => {
    setDemoLoading(true);
    try {
      const { code, meId } = await createDemoEvent();
      await setMe(code, meId);
      router.push(`/event/${code}`);
    } catch (e) {
      toast('Não consegui criar o exemplo', 'error');
    } finally {
      setDemoLoading(false);
    }
  };

  const confirmRemove = (item: MyEvent) => {
    Alert.alert(
      'Remover da lista?',
      item.local
        ? 'Este evento só existe neste celular e será apagado.'
        : 'O evento continua existindo pros outros. Você pode voltar com o código.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: async () => {
            await removeMyEvent(item.code);
            if (item.local) await deleteLocalEvent(item.code);
            reloadMyEvents();
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <HeroHeader>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <T variant="caption" color="rgba(255,255,255,0.85)" style={{ fontSize: 15 }}>
              Oi! 👋
            </T>
            <Text style={styles.logo}>
              Divide<Text style={{ color: colors.yellow }}>Aí</Text>
            </Text>
          </View>
          <IconButton icon="⚙" light onPress={() => router.push('/settings')} label="Configurações" />
        </Row>
        <T color="rgba(255,255,255,0.9)" style={{ marginTop: 6, fontSize: 15 }}>
          Racha a conta da viagem sem planilha e sem treta.
        </T>
        <Row style={{ marginTop: 18 }}>
          <Bouncy style={[styles.heroBtn, { backgroundColor: '#fff' }]} onPress={() => router.push('/new')}>
            <Text style={{ fontSize: 20 }}>✨</Text>
            <Text style={[styles.heroBtnText, { color: colors.primary }]}>Novo evento</Text>
          </Bouncy>
          <Bouncy style={[styles.heroBtn, { backgroundColor: 'rgba(255,255,255,0.2)' }]} onPress={() => router.push('/join')}>
            <Text style={{ fontSize: 20 }}>🔑</Text>
            <Text style={[styles.heroBtnText, { color: '#fff' }]}>Tenho código</Text>
          </Bouncy>
        </Row>
      </HeroHeader>

      <FlatList
        data={events}
        keyExtractor={(e) => e.code}
        contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 60 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await loadSnapshots();
              setRefreshing(false);
            }}
          />
        }
        ListHeaderComponent={events.length ? <T variant="label">Seus eventos</T> : undefined}
        ListEmptyComponent={
          <Empty emoji="🧳" title="Nenhum evento ainda" text="Crie um evento pra viagem, festa ou rolê e chame a galera com um código.">
            <Button title="Ver um exemplo" icon="👀" variant="secondary" onPress={openDemo} loading={demoLoading} style={{ marginTop: 12 }} />
          </Empty>
        }
        renderItem={({ item, index }) => (
          <EventCard item={item} snapshot={snapshots[item.code] ?? null} index={index} onLongPress={() => confirmRemove(item)} />
        )}
      />
    </View>
  );
}

const CARD_GRADIENTS = [gradients.hero, gradients.sunset, gradients.mint, gradients.sun] as const;

function EventCard({ item, snapshot, index, onLongPress }: { item: MyEvent; snapshot: EventData | null; index: number; onLongPress: () => void }) {
  const total = snapshot ? eventTotal(snapshot) : null;
  const me = snapshot && item.meId ? summarize(snapshot).find((s) => s.participant.id === item.meId) : null;
  const people = snapshot?.participants ?? [];
  return (
    <Bouncy onPress={() => router.push(`/event/${item.code}`)} onLongPress={onLongPress} style={[styles.eventCard]}>
      <LinearGradient colors={CARD_GRADIENTS[index % CARD_GRADIENTS.length]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.eventEmoji}>
        <Text style={{ fontSize: 30 }}>{item.emoji}</Text>
      </LinearGradient>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="h2" numberOfLines={1}>
          {item.name || item.code}
        </T>
        <T variant="caption">
          {people.length ? `${people.length} pessoas · ` : ''}
          {total !== null ? formatMoney(total) : item.local ? 'Neste celular' : `Código ${item.code}`}
        </T>
        {me && Math.abs(me.balance) > 0 ? (
          <Text style={[styles.balance, { color: me.balance > 0 ? colors.green : colors.red }]}>
            {me.balance > 0 ? `Você recebe ${formatMoney(me.balance)}` : `Você deve ${formatMoney(-me.balance)}`}
          </Text>
        ) : me ? (
          <Text style={[styles.balance, { color: colors.inkSoft }]}>Você está quite ✅</Text>
        ) : null}
      </View>
      <Text style={{ fontSize: 22, color: colors.line }}>›</Text>
    </Bouncy>
  );
}

const styles = StyleSheet.create({
  logo: { fontFamily: fonts.displayBold, fontSize: 40, color: '#fff', letterSpacing: -0.5 },
  heroBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: radius.md },
  heroBtnText: { fontFamily: fonts.bodyBlack, fontSize: 15 },
  eventCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, ...shadow, shadowOpacity: 0.07 },
  eventEmoji: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  balance: { fontFamily: fonts.bodyBlack, fontSize: 13, marginTop: 2 },
});
