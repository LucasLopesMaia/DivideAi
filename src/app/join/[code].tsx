import { useLocalSearchParams } from 'expo-router';
import { JoinScreen } from '../../components/JoinScreen';

/** Deep link: divideai://join/ABC123 */
export default function JoinWithCode() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <JoinScreen initialCode={code} />;
}
