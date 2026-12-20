import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Chip, Empty, Row, T, Bouncy } from '../ui';
import { getCategory } from '../../lib/categories';
import { expenseOwed } from '../../lib/split';
import { formatMoney } from '../../lib/money';
import { colors, fonts, radius, shadow } from '../../lib/theme';
import type { EventData, Expense } from '../../lib/types';

export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(today) - startOf(d)) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  const weekday = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()];
  return `${weekday}, ${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}`;
}

type Filter = 'all' | 'mine' | 'paid';

export function ExpensesTab({ event, meId }: { event: EventData; meId: string | null }) {
  const [filter, setFilter] = useState<Filter>('all');
  const people = useMemo(() => new Map(event.participants.map((p) => [p.id, p])), [event.participants]);

  const groups = useMemo(() => {
    const list = event.expenses.filter((e) => {
      if (filter === 'mine') return !!meId && e.shares.some((s) => s.participantId === meId);
      if (filter === 'paid') return e.paidBy === meId;
      return true;
    });
    const out: { label: string; total: number; items: Expense[] }[] = [];
    for (const e of list) {
      const label = dayLabel(e.date);
      const last = out[out.length - 1];
      if (last && last.label === label) {
        last.items.push(e);
        last.total += e.amount;
      } else out.push({ label, total: e.amount, items: [e] });
    }
    return out;
  }, [event.expenses, filter, meId]);

  if (event.expenses.length === 0) {
    return (
      <Empty emoji="🧾" title="Nenhum gasto ainda" text="Toque no botão + pra lançar o primeiro. Leva uns 5 segundos, prometo." />
    );
  }

  return (
    <View style={{ gap: 14 }}>
      {meId ? (
        <Row gap={8}>
          <Chip label="Todos" selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label="Que participei" selected={filter === 'mine'} onPress={() => setFilter('mine')} />
          <Chip label="Que paguei" selected={filter === 'paid'} onPress={() => setFilter('paid')} />
        </Row>
      ) : null}
      {groups.length === 0 ? <Empty emoji="🔍" title="Nada por aqui" /> : null}
      {groups.map((g) => (
        <View key={g.label} style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between', paddingHorizontal: 4 }}>
            <T variant="label">{g.label}</T>
            <T variant="caption">{formatMoney(g.total)}</T>
          </Row>
          <View style={styles.group}>
            {g.items.map((e, i) => {
              const cat = getCategory(e.category);
              const payer = people.get(e.paidBy);
              const myPart = meId ? expenseOwed(e)[meId] ?? 0 : 0;
              const count = e.shares.length;
              return (
                <Bouncy
                  key={e.id}
                  onPress={() => router.push({ pathname: '/event/[code]/expense', params: { code: event.code, id: e.id } })}
                  style={[styles.item, i > 0 && styles.itemBorder]}
                >
                  <View style={[styles.catBubble, { backgroundColor: cat.color + '22' }]}>
                    <Text style={{ fontSize: 22 }}>{cat.emoji}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T style={styles.desc} numberOfLines={1}>
                      {e.description}
                    </T>
                    <Row gap={6}>
                      {payer ? <Avatar emoji={payer.emoji} color={payer.color} size={18} /> : null}
                      <T variant="caption" numberOfLines={1} style={{ flexShrink: 1 }}>
                        {payer ? (payer.id === meId ? 'Você pagou' : `${payer.name} pagou`) : 'Alguém pagou'}
                        {count === event.participants.length ? ' · todos' : count === 1 ? ' · só 1' : ` · ${count} pessoas`}
                      </T>
                    </Row>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.amount}>{formatMoney(e.amount)}</Text>
                    {meId ? (
                      <Text style={[styles.mine, { color: myPart ? colors.primary : '#B8B1D6' }]}>
                        {myPart ? `sua parte ${formatMoney(myPart)}` : 'fora dessa'}
                      </Text>
                    ) : null}
                  </View>
                </Bouncy>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: '#fff', borderRadius: radius.lg, ...shadow, shadowOpacity: 0.06, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  itemBorder: { borderTopWidth: 1, borderTopColor: '#F1EDFB' },
  catBubble: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  desc: { fontFamily: fonts.bodyBlack, fontSize: 15.5 },
  amount: { fontFamily: fonts.displayBold, fontSize: 16, color: colors.ink },
  mine: { fontFamily: fonts.bodyBold, fontSize: 11.5, marginTop: 2 },
});
