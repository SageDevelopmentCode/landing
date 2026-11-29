// Staff To-Dos — Garden. A to-do list per staff member that anyone on staff
// can add to. Data + writes in useStaffTodos(); feedback in useTodosFeedback();
// UI in src/features/staff-todos/garden/. See the sagefield-garden-mobile skill
// (staff.md).
import { Garden } from "@/components/garden";
import { BottomTabInset } from "@/constants/theme";
import { TodosChrome } from "@/features/staff-todos/garden/TodoComposeSheet";
import { TodosBody, TodosHero } from "@/features/staff-todos/garden/TodosParts";
import { useTodosFeedback } from "@/features/staff-todos/garden/useTodosFeedback";
import { useStaffTodos } from "@/features/staff-todos/useStaffTodos";
import { RefreshControl, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function StaffTodosScreen() {
  const t = useStaffTodos();
  const fb = useTodosFeedback(t);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Garden.cream }} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: BottomTabInset + 32 }}
        refreshControl={
          <RefreshControl refreshing={fb.refreshing} onRefresh={() => void fb.refresh()} tintColor={Garden.sage} />
        }
      >
        <TodosHero fb={fb} />
        <TodosBody t={t} fb={fb} />
      </ScrollView>
      <TodosChrome t={t} fb={fb} />
    </SafeAreaView>
  );
}
