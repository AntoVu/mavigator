import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { WeekView } from '@/components/schedule/week-view';
import type { ScheduleClass } from '@/types/schedule';

const course = (id: string, days: number[]): ScheduleClass => ({
  id,
  courseCode: id,
  courseName: id,
  buildingId: 'academic-nedderman-hall',
  roomNumber: '111',
  startTime: '9:30 AM',
  endTime: '10:50 AM',
  days,
  completed: false,
});

const labels = (tree: ReactTestRenderer) =>
  tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.accessibilityLabel === 'string').map((n) => n.props.accessibilityLabel as string);
const press = (tree: ReactTestRenderer, label: string) =>
  act(() => tree.root.findAll((n) => typeof n.props.onPress === 'function' && String(n.props.accessibilityLabel).startsWith(label))[0].props.onPress());
const blocks = (tree: ReactTestRenderer) => labels(tree).filter((label) => /^\w+: /.test(label)).map((label) => label.split(',')[0]);

it('shows one day when its heading is pressed, and the week again after', () => {
  let tree!: ReactTestRenderer;
  act(() => {
    // A Wednesday.
    tree = create(<WeekView classes={[course('CSE', [2, 4]), course('MATH', [1, 3])]} now={new Date(2026, 11, 30, 12)} onPress={() => {}} />);
  });
  const week = ['Monday: MATH', 'Tuesday: CSE', 'Wednesday: MATH', 'Thursday: CSE'];
  expect(blocks(tree)).toEqual(week);

  press(tree, 'Tuesday 29');
  expect(blocks(tree)).toEqual(['Tuesday: CSE']);
  press(tree, 'Friday 1');
  expect(blocks(tree)).toEqual([]);
  expect(JSON.stringify(tree.toJSON())).toContain('No classes on Friday.');
  press(tree, 'Friday 1');
  expect(blocks(tree)).toEqual(week);

  press(tree, 'Monday 28');
  press(tree, 'Show the whole week');
  expect(blocks(tree)).toEqual(week);
});
