import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Avatar, Card, Empty, Row, T } from '../ui';
import { Bars, Donut, Meter } from '../charts';
import { CATEGORIES, getCategory } from '../../lib/categories';
import { eventTotal, summarize } from '../../lib/split';
import { formatMoney, formatMoneyShort } from '../../lib/money';
import { colors, fonts, gradients, radius } from '../../lib/theme';
import type { EventData } from '../../lib/types';

export function DashboardTab({ event, meId }: { event: EventData; meId: string | null }) {
  const total = eventTotal(event);
  const summaries = useMemo(() => summarize(event), [event]);
  const me = summaries.find((s) => s.participant.id === meId);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of event.expenses) map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    return CATEGORIES.map((c) => ({ cat: c, value: map.get(c.id) ?? 0 }))
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [event.expenses]);

  const byDay = useMemo(() => {
    const map = new Map<string, { date: Date; value: number }>();
    for (const e of event.expenses) {
      const d = new Date(e.date);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const cur = map.get(key) ?? { date: new Date(d.getFullYear(), d.getMonth(), d.getDate()), value: 0 };
      cur.value += e.amount;
      map.set(key, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(-8)
      .map((d) => ({ label: `${d.date.getDate()}/${d.date.getMonth() + 1}`, value: d.value }));
  }, [event.expenses]);

  if (event.expenses.length === 0) {
    return <Empty emoji="📊" title="O painel aparece aqui" text="Assim que tiver gastos, você vê pra onde o dinheiro está indo." />;
  }

  const topPayer = [...summaries].sort((a, b) => b.paid - a.paid)[0];
  const biggest = [...event.expenses].sort((a, b) => b.amount - a.amount)[0];
  const avg = event.participants.length ? Math.round(total / event.participants.length) : 0;
  const maxPerson = Math.max(1, ...summaries.map((s) => Math.max(s.paid, s.owed)));

  return (
    <View style={{ gap: 14 }}>
      {me ? (
        <LinearGradient colors={gradients.sunset} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.meCard}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ gap: 2 }}>
              <Text style={styles.meLabel}>Sua parte na brincadeira</Text>
              <Text style={styles.meValue}>{formatMoney(me.owed)}</Text>
            </View>
            <Avatar emoji={me.participant.emoji} color="#ffffff" size={52} />
          </Row>
          <Row style={{ marginTop: 12 }} gap={18}>
            <View>
              <Text style={styles.meLabel}>Você pagou</Text>
              <Text style={styles.meSmall}>{formatMoney(me.paid)}</Text>
            </View>
            <View>
              <Text style={styles.meLabel}>{event.participants.length > 0 ? 'Média por pessoa' : ''}</Text>
              <Text style={styles.meSmall}>{formatMoney(avg)}</Text>
            </View>
          </Row>
        </LinearGradient>
      ) : null}

      <Card style={{ gap: 14 }}>
        <T variant="h2">Pra onde foi o dinheiro</T>
        <Row gap={16} style={{ alignItems: 'center' }}>
          <Donut slices={byCategory.map((x) => ({ value: x.value, color: x.cat.color }))} size={150} stroke={22}>
            <T variant="caption">Total</T>
            <Text style={styles.donutValue}>{formatMoneyShort(total)}</Text>
          </Donut>
          <View style={{ flex: 1, gap: 8 }}>
            {byCategory.slice(0, 6).map((x) => (
              <Row key={x.cat.id} gap={8}>
                <View style={[styles.dot, { backgroundColor: x.cat.color }]} />
                <T style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 13.5 }} numberOfLines={1}>
                  {x.cat.emoji} {x.cat.label}
                </T>
                <T variant="caption">{Math.round((x.value / total) * 100)}%</T>
              </Row>
            ))}
          </View>
        </Row>
      </Card>

      <Row gap={12}>
        <FunFact emoji="🏆" title="Quem mais pagou" value={topPayer?.participant.name ?? '-'} sub={topPayer ? formatMoney(topPayer.paid) : ''} />
        <FunFact emoji="💸" title="Maior gasto" value={biggest?.description ?? '-'} sub={biggest ? formatMoney(biggest.amount) : ''} />
      </Row>
      <Row gap={12}>
        <FunFact emoji={byCategory[0] ? getCategory(byCategory[0].cat.id).emoji : '✨'} title="Categoria campeã" value={byCategory[0]?.cat.label ?? '-'} sub={byCategory[0] ? formatMoney(byCategory[0].value) : ''} />
        <FunFact emoji="🧾" title="Lançamentos" value={`${event.expenses.length}`} sub={`média ${formatMoney(Math.round(total / event.expenses.length))}`} />
      </Row>

      <Card style={{ gap: 14 }}>
        <T variant="h2">Pagou × consumiu</T>
        {summaries.map((s) => (
          <View key={s.participant.id} style={{ gap: 6 }}>
            <Row gap={8}>
              <Avatar emoji={s.participant.emoji} color={s.participant.color} size={28} />
              <T style={{ flex: 1, fontFamily: fonts.bodyBlack }} numberOfLines={1}>
                {s.participant.name}
                {s.participant.id === meId ? ' (você)' : ''}
              </T>
              <T variant="caption">
                {formatMoneyShort(s.paid)} / {formatMoneyShort(s.owed)}
              </T>
            </Row>
            <Meter value={s.paid} max={maxPerson} color={s.participant.color} />
            <Meter value={s.owed} max={maxPerson} color={s.participant.color + '66'} />
          </View>
        ))}
        <Row gap={14}>
          <Row gap={6}>
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
            <T variant="caption">pagou</T>
          </Row>
          <Row gap={6}>
            <View style={[styles.dot, { backgroundColor: colors.primary + '66' }]} />
            <T variant="caption">consumiu</T>
          </Row>
        </Row>
      </Card>

      {byDay.length > 1 ? (
        <Card style={{ gap: 14 }}>
          <T variant="h2">Gastos por dia</T>
          <Bars data={byDay} />
        </Card>
      ) : null}
    </View>
  );
}

function FunFact({ emoji, title, value, sub }: { emoji: string; title: string; value: string; sub: string }) {
  return (
    <Card style={{ flex: 1, gap: 4, padding: 14 }}>
      <Text style={{ fontSize: 26 }}>{emoji}</Text>
      <T variant="caption">{title}</T>
      <T style={{ fontFamily: fonts.display, fontSize: 17 }} numberOfLines={1}>
        {value}
      </T>
      <T variant="caption" style={{ color: colors.primary, fontFamily: fonts.bodyBlack }}>
        {sub}
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  meCard: { borderRadius: radius.lg, padding: 18 },
  meLabel: { color: 'rgba(255,255,255,0.85)', fontFamily: fonts.bodyBold, fontSize: 13 },
  meValue: { color: '#fff', fontFamily: fonts.displayBold, fontSize: 32 },
  meSmall: { color: '#fff', fontFamily: fonts.display, fontSize: 18 },
  donutValue: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.ink },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
