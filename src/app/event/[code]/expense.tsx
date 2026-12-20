import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Bouncy, Button, Card, Chip, IconButton, Row, SimpleHeader, T, tap, toast } from '../../../components/ui';
import { CATEGORIES, getCategory, guessCategory } from '../../../lib/categories';
import { deleteExpense, saveExpense } from '../../../lib/backend';
import { mutate, useEvent } from '../../../lib/store';
import { digitsToCents, formatMoney } from '../../../lib/money';
import { splitByWeights, validateExpense } from '../../../lib/split';
import { uuid } from '../../../lib/id';
import { colors, fonts, radius } from '../../../lib/theme';
import type { Expense, SplitMode } from '../../../lib/types';

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export default function ExpenseScreen() {
  const { code, id } = useLocalSearchParams<{ code: string; id?: string }>();
  const { data: event, meId } = useEvent(code);
  const existing = useMemo(() => event?.expenses.find((e) => e.id === id), [event, id]);
  const insets = useSafeAreaInsets();

  const [amount, setAmount] = useState(existing?.amount ?? 0);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [category, setCategory] = useState<string>(existing?.category ?? 'other');
  const [categoryTouched, setCategoryTouched] = useState(Boolean(existing));
  const [paidBy, setPaidBy] = useState<string>(existing?.paidBy ?? meId ?? event?.participants[0]?.id ?? '');
  const [selected, setSelected] = useState<string[]>(
    existing ? existing.shares.map((s) => s.participantId) : event?.participants.map((p) => p.id) ?? [],
  );
  const [mode, setMode] = useState<SplitMode>(existing?.splitMode ?? 'equal');
  const [weights, setWeights] = useState<Record<string, number>>(() =>
    Object.fromEntries((existing?.shares ?? []).map((s) => [s.participantId, s.weight ?? 1])),
  );
  const [amounts, setAmounts] = useState<Record<string, number>>(() =>
    Object.fromEntries((existing?.shares ?? []).map((s) => [s.participantId, s.amount ?? 0])),
  );
  const [date, setDate] = useState<Date>(existing ? new Date(existing.date) : new Date());
  const [saving, setSaving] = useState(false);
  const amountInput = useRef<React.ComponentRef<typeof TextInput>>(null);

  // the event may load after the screen opens (deep link / slow network)
  const initialized = useRef(Boolean(existing) || Boolean(event));
  useEffect(() => {
    if (initialized.current || !event) return;
    initialized.current = true;
    setPaidBy(meId ?? event.participants[0]?.id ?? '');
    setSelected(event.participants.map((p) => p.id));
  }, [event, meId]);

  if (!event) {
    return (
      <View style={{ flex: 1 }}>
        <SimpleHeader title="Carregando…" onBack={() => router.back()} />
      </View>
    );
  }

  const people = event.participants;
  const orderedSelected = people.map((p) => p.id).filter((pid) => selected.includes(pid));

  const toggle = (pid: string) => {
    tap();
    setSelected((s) => (s.includes(pid) ? s.filter((x) => x !== pid) : [...s, pid]));
  };

  const preview = (() => {
    if (!amount || orderedSelected.length === 0) return {} as Record<string, number>;
    if (mode === 'amounts') return Object.fromEntries(orderedSelected.map((pid) => [pid, amounts[pid] ?? 0]));
    const w = orderedSelected.map((pid) => (mode === 'weights' ? weights[pid] ?? 1 : 1));
    const parts = splitByWeights(amount, w);
    return Object.fromEntries(orderedSelected.map((pid, i) => [pid, parts[i]]));
  })();

  const amountsSum = orderedSelected.reduce((a, pid) => a + (amounts[pid] ?? 0), 0);

  const build = (): Expense => ({
    id: existing?.id ?? uuid(),
    description: description.trim(),
    amount,
    paidBy,
    category,
    date: (() => {
      // keep the original time when editing the same day, otherwise use noon to avoid timezone surprises
      if (existing && sameDay(new Date(existing.date), date)) return existing.date;
      const d = new Date(date);
      if (sameDay(d, new Date())) return new Date().toISOString();
      d.setHours(12, 0, 0, 0);
      return d.toISOString();
    })(),
    splitMode: mode,
    shares: orderedSelected.map((pid) =>
      mode === 'amounts' ? { participantId: pid, amount: amounts[pid] ?? 0 } : { participantId: pid, weight: mode === 'weights' ? weights[pid] ?? 1 : 1 },
    ),
    createdAt: existing?.createdAt,
  });

  const save = async (another = false) => {
    const expense = build();
    const err = validateExpense(expense);
    if (err) {
      tap('warning');
      return toast(err, 'error');
    }
    setSaving(true);
    try {
      await mutate(event.code, () => saveExpense(event.code, expense));
      tap('success');
      if (another) {
        toast(`Lançado: ${expense.description} ✔`);
        setAmount(0);
        setDescription('');
        setCategory('other');
        setCategoryTouched(false);
        amountInput.current?.focus();
      } else {
        router.back();
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erro ao salvar', 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    if (!existing) return;
    Alert.alert('Apagar gasto?', `"${existing.description}" some pra todo mundo.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          try {
            await mutate(event.code, () => deleteExpense(event.code, existing.id));
            router.back();
          } catch (e) {
            toast(e instanceof Error ? e.message : 'Erro', 'error');
          }
        },
      },
    ]);
  };

  const cat = getCategory(category);
  const dateChips = [0, 1, 2].map((n) => ({ n, d: daysAgo(n), label: n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : 'Anteontem' }));
  const customDate = !dateChips.some((c) => sameDay(c.d, date));

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <SimpleHeader
        title={existing ? 'Editar gasto' : 'Novo gasto'}
        onBack={() => router.back()}
        right={existing ? <IconButton icon="🗑" onPress={remove} label="Apagar" /> : undefined}
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        {/* amount */}
        <Bouncy onPress={() => amountInput.current?.focus()} style={[styles.amountCard, { backgroundColor: cat.color + '1F' }]}>
          <Text style={{ fontSize: 34 }}>{cat.emoji}</Text>
          <Text style={[styles.amountText, amount === 0 && { color: '#B8B1D6' }]} adjustsFontSizeToFit numberOfLines={1}>
            {formatMoney(amount)}
          </Text>
          <TextInput
            ref={amountInput}
            value={amount ? String(amount) : ''}
            onChangeText={(t) => setAmount(digitsToCents(t))}
            keyboardType="number-pad"
            autoFocus={!existing}
            style={styles.hiddenInput}
            caretHidden
          />
        </Bouncy>

        <TextInput
          value={description}
          onChangeText={(t) => {
            setDescription(t);
            if (!categoryTouched) setCategory(guessCategory(t) ?? 'other');
          }}
          placeholder="O que foi? (ex.: almoço, uber, mercado)"
          placeholderTextColor="#ABA3C9"
          style={styles.descInput}
          maxLength={80}
          returnKeyType="done"
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
          {CATEGORIES.map((c) => (
            <Chip
              key={c.id}
              label={c.label}
              icon={c.emoji}
              color={c.color}
              selected={category === c.id}
              onPress={() => {
                setCategory(c.id);
                setCategoryTouched(true);
              }}
            />
          ))}
        </ScrollView>

        {/* payer */}
        <View style={{ gap: 8 }}>
          <T variant="label">Quem pagou</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }} keyboardShouldPersistTaps="handled">
            {people.map((p) => (
              <Bouncy key={p.id} onPress={() => (tap(), setPaidBy(p.id))} style={[styles.payer, paidBy === p.id && { backgroundColor: p.color, borderColor: p.color }]}>
                <Text style={{ fontSize: 20 }}>{p.emoji}</Text>
                <Text style={[styles.payerText, paidBy === p.id && { color: '#fff' }]}>{p.id === meId ? 'Eu' : p.name}</Text>
              </Bouncy>
            ))}
          </ScrollView>
        </View>

        {/* split */}
        <Card style={{ gap: 14 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="label">Dividir entre</T>
            <Row gap={6}>
              <Chip label="Todos" selected={selected.length === people.length} onPress={() => setSelected(people.map((p) => p.id))} />
              <Chip label="Só quem pagou" selected={selected.length === 1 && selected[0] === paidBy} onPress={() => setSelected([paidBy])} />
            </Row>
          </Row>
          <View style={styles.grid}>
            {people.map((p) => {
              const on = selected.includes(p.id);
              return (
                <Bouncy key={p.id} onPress={() => toggle(p.id)} style={[styles.person, { opacity: on ? 1 : 0.45 }]}>
                  <View>
                    <Avatar emoji={p.emoji} color={p.color} size={50} ring={on} />
                    {on ? (
                      <View style={[styles.check, { backgroundColor: p.color }]}>
                        <Text style={{ color: '#fff', fontSize: 11, fontFamily: fonts.bodyBlack }}>✓</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.personName} numberOfLines={1}>
                    {p.id === meId ? 'Eu' : p.name}
                  </Text>
                  <Text style={styles.personPart}>{on && preview[p.id] !== undefined ? formatMoney(preview[p.id]) : '—'}</Text>
                </Bouncy>
              );
            })}
          </View>

          <View style={styles.segment}>
            {(
              [
                ['equal', 'Igual'],
                ['weights', 'Por peso'],
                ['amounts', 'Por valor'],
              ] as [SplitMode, string][]
            ).map(([m, label]) => (
              <Bouncy key={m} onPress={() => (tap(), setMode(m))} style={[styles.segBtn, mode === m && styles.segOn]}>
                <Text style={[styles.segText, mode === m && { color: colors.primary }]}>{label}</Text>
              </Bouncy>
            ))}
          </View>

          {mode === 'equal' && orderedSelected.length > 0 && amount > 0 ? (
            <T variant="caption" style={{ textAlign: 'center' }}>
              {orderedSelected.length === 1
                ? 'Gasto individual — ninguém mais paga por ele'
                : `${formatMoney(Math.floor(amount / orderedSelected.length))} pra cada um dos ${orderedSelected.length}`}
            </T>
          ) : null}

          {mode === 'weights' &&
            orderedSelected.map((pid) => {
              const p = people.find((x) => x.id === pid)!;
              const w = weights[pid] ?? 1;
              return (
                <Row key={pid}>
                  <Avatar emoji={p.emoji} color={p.color} size={30} />
                  <T style={{ flex: 1, fontFamily: fonts.bodyBold }}>{p.name}</T>
                  <IconButton icon="−" onPress={() => setWeights((x) => ({ ...x, [pid]: Math.max(0, w - 1) }))} />
                  <Text style={styles.weight}>{w}×</Text>
                  <IconButton icon="+" onPress={() => setWeights((x) => ({ ...x, [pid]: w + 1 }))} />
                </Row>
              );
            })}
          {mode === 'weights' ? <T variant="caption">Ex.: casal = 2×, quem bebeu o dobro = 2×.</T> : null}

          {mode === 'amounts' && (
            <>
              {orderedSelected.map((pid) => {
                const p = people.find((x) => x.id === pid)!;
                const v = amounts[pid] ?? 0;
                return (
                  <Row key={pid}>
                    <Avatar emoji={p.emoji} color={p.color} size={30} />
                    <T style={{ flex: 1, fontFamily: fonts.bodyBold }}>{p.name}</T>
                    <TextInput
                      value={v ? formatMoney(v, { symbol: false }) : ''}
                      onChangeText={(t) => setAmounts((x) => ({ ...x, [pid]: digitsToCents(t) }))}
                      placeholder="0,00"
                      placeholderTextColor="#ABA3C9"
                      keyboardType="number-pad"
                      style={styles.amountField}
                    />
                  </Row>
                );
              })}
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="caption">
                  {amountsSum === amount ? 'Fechou certinho ✅' : amountsSum < amount ? `Faltam ${formatMoney(amount - amountsSum)}` : `Passou ${formatMoney(amountsSum - amount)}`}
                </T>
                {amountsSum !== amount && orderedSelected.length > 0 ? (
                  <Chip
                    label="Completar"
                    onPress={() => {
                      // put the difference on the last selected person
                      const last = orderedSelected[orderedSelected.length - 1];
                      setAmounts((x) => ({ ...x, [last]: Math.max(0, (x[last] ?? 0) + amount - amountsSum) }));
                    }}
                  />
                ) : null}
              </Row>
            </>
          )}
        </Card>

        {/* date */}
        <View style={{ gap: 8 }}>
          <T variant="label">Quando</T>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {dateChips.map((c) => (
              <Chip key={c.n} label={c.label} selected={sameDay(c.d, date)} onPress={() => setDate(c.d)} />
            ))}
            <Chip
              label={customDate ? `${date.getDate()}/${date.getMonth() + 1}` : '‹ dia antes'}
              selected={customDate}
              onPress={() => {
                const d = new Date(date);
                d.setDate(d.getDate() - 1);
                setDate(d);
              }}
            />
          </Row>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        {!existing ? <Button title="Salvar +1" variant="secondary" onPress={() => save(true)} disabled={saving} style={{ flex: 1 }} /> : null}
        <Button title={existing ? 'Salvar alterações' : 'Salvar'} icon="✔" onPress={() => save(false)} loading={saving} style={{ flex: 1.6 }} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  amountCard: { borderRadius: radius.lg, paddingVertical: 22, alignItems: 'center', gap: 4 },
  amountText: { fontFamily: fonts.displayBold, fontSize: 48, color: colors.ink, letterSpacing: -1, paddingHorizontal: 16 },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  descInput: {
    backgroundColor: '#fff',
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    color: colors.ink,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  payer: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: '#fff' },
  payerText: { fontFamily: fonts.bodyBlack, fontSize: 15, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  person: { width: '25%', alignItems: 'center', gap: 3 },
  personName: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink, maxWidth: 76 },
  personPart: { fontFamily: fonts.bodyBlack, fontSize: 11.5, color: colors.primary },
  check: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  segment: { flexDirection: 'row', backgroundColor: '#F1EDFB', borderRadius: radius.sm, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 10 },
  segOn: { backgroundColor: '#fff' },
  segText: { fontFamily: fonts.bodyBlack, fontSize: 13.5, color: colors.inkSoft },
  weight: { fontFamily: fonts.displayBold, fontSize: 18, minWidth: 34, textAlign: 'center', color: colors.ink },
  amountField: { minWidth: 100, textAlign: 'right', borderWidth: 1.5, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontFamily: fonts.bodyBlack, fontSize: 15, color: colors.ink, backgroundColor: '#FBFAFF' },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line },
});
