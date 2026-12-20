import { useLocalSearchParams } from 'expo-router';
import { JoinScreen } from '../../components/JoinScreen';

export default function Join() {
  const { c } = useLocalSearchParams<{ c?: string }>();
  return <JoinScreen initialCode={c} />;
}
