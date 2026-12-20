import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Avatar, Button, Chip, Field, Row, T, Bouncy } from './ui';
import { PIX_TYPES, guessPixType } from '../lib/pix';
import { PERSON_COLORS, PERSON_EMOJIS } from '../lib/theme';
import type { Participant, PixType } from '../lib/types';

/** Edit name, avatar and Pix key of a participant */
export function PersonForm({
  initial,
  onSave,
  onDelete,
  saveLabel = 'Salvar',
  loading,
}: {
  initial: Participant;
  onSave: (p: Participant) => void;
  onDelete?: () => void;
  saveLabel?: string;
  loading?: boolean;
}) {
  const [name, setName] = useState(initial.name);
  const [emoji, setEmoji] = useState(initial.emoji);
  const [color, setColor] = useState(initial.color);
  const [pix, setPix] = useState(initial.pix ?? '');
  const [pixType, setPixType] = useState<PixType | null>(initial.pixType ?? null);

  const placeholder = PIX_TYPES.find((t) => t.type === pixType)?.placeholder ?? 'CPF, celular, e-mail ou aleatória';

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16, paddingBottom: 10 }}>
      <Row gap={14}>
        <Avatar emoji={emoji} color={color} size={64} ring />
        <View style={{ flex: 1 }}>
          <Field label="Nome" value={name} onChangeText={setName} placeholder="Como a galera te chama" maxLength={40} autoFocus={!initial.name} />
        </View>
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} keyboardShouldPersistTaps="handled">
        {PERSON_EMOJIS.map((e) => (
          <Bouncy key={e} onPress={() => setEmoji(e)} style={{ opacity: e === emoji ? 1 : 0.55 }}>
            <Avatar emoji={e} color={color} size={42} ring={e === emoji} />
          </Bouncy>
        ))}
      </ScrollView>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {PERSON_COLORS.map((c) => (
          <Bouncy
            key={c}
            onPress={() => setColor(c)}
            style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c, borderWidth: c === color ? 3 : 0, borderColor: '#fff', transform: [{ scale: c === color ? 1.15 : 1 }] }}
          />
        ))}
      </Row>
      <View style={{ gap: 8 }}>
        <Field
          label="Chave Pix (opcional)"
          value={pix}
          onChangeText={(t) => {
            setPix(t);
            const guess = guessPixType(t);
            if (guess && (!pixType || pixType !== guess)) setPixType(guess);
          }}
          placeholder={placeholder}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {pix.trim() ? (
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {PIX_TYPES.map((t) => (
              <Chip key={t.type} label={t.label} selected={pixType === t.type} onPress={() => setPixType(t.type)} />
            ))}
          </Row>
        ) : (
          <T variant="caption">Com a chave, a galera te paga com Pix copia e cola já com o valor certinho.</T>
        )}
      </View>
      <Button
        title={saveLabel}
        loading={loading}
        disabled={!name.trim()}
        onPress={() =>
          onSave({
            ...initial,
            name: name.trim(),
            emoji,
            color,
            pix: pix.trim() || null,
            pixType: pix.trim() ? pixType ?? guessPixType(pix) ?? 'random' : null,
          })
        }
      />
      {onDelete ? <Button title="Remover pessoa" variant="danger" onPress={onDelete} /> : null}
    </ScrollView>
  );
}
