import { ManualAddClassForm } from '@/components/schedule/manual-add-class-form';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import type { ScheduleClass } from '@/types/schedule';

type AddClassSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Change this class instead of adding one. */
  editing?: ScheduleClass;
  /** Offers the MyMav import under the form. */
  onImport?: () => void;
};

export function AddClassSheet({ visible, onClose, editing, onImport }: AddClassSheetProps) {
  return (
    <BottomSheet visible={visible} title={editing ? 'Edit class' : 'Add class'} onClose={onClose}>
      <ManualAddClassForm key={editing?.id} editing={editing} onSuccess={onClose} onCancel={onClose} showCancelButton />
      {onImport ? <Button kind="quiet" icon="import" label="Import from MyMav instead" onPress={onImport} style={{ marginTop: 8 }} /> : null}
    </BottomSheet>
  );
}
