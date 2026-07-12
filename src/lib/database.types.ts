/**
 * Supabase database types.
 *
 * Regenerate with `npm run db:types` against a running local stack — this
 * file mirrors supabase/migrations exactly and must never drift from it.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          timezone: string;
          life_score_weights: Json;
          telegram_chat_id: string | null;
          notification_prefs: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          timezone?: string;
          life_score_weights?: Json;
          telegram_chat_id?: string | null;
          notification_prefs?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          timezone?: string;
          life_score_weights?: Json;
          telegram_chat_id?: string | null;
          notification_prefs?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      identities: {
        Row: {
          id: string;
          user_id: string;
          statement: string;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          statement: string;
          status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          statement?: string;
          status?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      goals: {
        Row: {
          id: string;
          user_id: string;
          parent_goal_id: string | null;
          identity_id: string | null;
          level: string;
          title: string;
          description: string | null;
          objective: string | null;
          domain: string | null;
          target_date: string | null;
          progress: number;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          parent_goal_id?: string | null;
          identity_id?: string | null;
          level: string;
          title: string;
          description?: string | null;
          objective?: string | null;
          domain?: string | null;
          target_date?: string | null;
          progress?: number;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          parent_goal_id?: string | null;
          identity_id?: string | null;
          level?: string;
          title?: string;
          description?: string | null;
          objective?: string | null;
          domain?: string | null;
          target_date?: string | null;
          progress?: number;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      key_results: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string;
          description: string;
          metric: string | null;
          target: number;
          current: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          goal_id: string;
          description: string;
          metric?: string | null;
          target?: number;
          current?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          goal_id?: string;
          description?: string;
          metric?: string | null;
          target?: number;
          current?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string | null;
          title: string;
          notes: string | null;
          due_date: string | null;
          priority: string;
          tags: string[];
          energy_label: string | null;
          est_minutes: number | null;
          status: string;
          recurrence: Json | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          goal_id?: string | null;
          title: string;
          notes?: string | null;
          due_date?: string | null;
          priority?: string;
          tags?: string[];
          energy_label?: string | null;
          est_minutes?: number | null;
          status?: string;
          recurrence?: Json | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          goal_id?: string | null;
          title?: string;
          notes?: string | null;
          due_date?: string | null;
          priority?: string;
          tags?: string[];
          energy_label?: string | null;
          est_minutes?: number | null;
          status?: string;
          recurrence?: Json | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      habits: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          cadence: string;
          target_count: number;
          goal_id: string | null;
          identity_id: string | null;
          color: string | null;
          archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          cadence?: string;
          target_count?: number;
          goal_id?: string | null;
          identity_id?: string | null;
          color?: string | null;
          archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          cadence?: string;
          target_count?: number;
          goal_id?: string | null;
          identity_id?: string | null;
          color?: string | null;
          archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      habit_logs: {
        Row: {
          id: string;
          user_id: string;
          habit_id: string;
          date: string;
          count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          habit_id: string;
          date: string;
          count?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          habit_id?: string;
          date?: string;
          count?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      wellbeing_logs: {
        Row: {
          id: string;
          user_id: string;
          date: string;
          mood: number | null;
          energy: number | null;
          sleep_hours: number | null;
          sleep_quality: number | null;
          note: string | null;
          tags: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          date: string;
          mood?: number | null;
          energy?: number | null;
          sleep_hours?: number | null;
          sleep_quality?: number | null;
          note?: string | null;
          tags?: string[];
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          date?: string;
          mood?: number | null;
          energy?: number | null;
          sleep_hours?: number | null;
          sleep_quality?: number | null;
          note?: string | null;
          tags?: string[];
          created_at?: string;
        };
        Relationships: [];
      };
      accounts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          type: string;
          balance: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          type?: string;
          balance?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          type?: string;
          balance?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          id: string;
          user_id: string;
          account_id: string | null;
          amount: number;
          direction: string;
          category: string;
          bucket: string;
          note: string | null;
          occurred_on: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          account_id?: string | null;
          amount: number;
          direction: string;
          category: string;
          bucket?: string;
          note?: string | null;
          occurred_on: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          account_id?: string | null;
          amount?: number;
          direction?: string;
          category?: string;
          bucket?: string;
          note?: string | null;
          occurred_on?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          amount: number;
          cadence: string;
          next_due: string | null;
          category: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          amount: number;
          cadence?: string;
          next_due?: string | null;
          category?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          amount?: number;
          cadence?: string;
          next_due?: string | null;
          category?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      learning_items: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          title: string;
          status: string;
          progress: number;
          notes: string | null;
          takeaways: string[];
          goal_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type?: string;
          title: string;
          status?: string;
          progress?: number;
          notes?: string | null;
          takeaways?: string[];
          goal_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: string;
          title?: string;
          status?: string;
          progress?: number;
          notes?: string | null;
          takeaways?: string[];
          goal_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      journal_entries: {
        Row: {
          id: string;
          user_id: string;
          date: string;
          body_md: string;
          mood_ref: string | null;
          search: unknown | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          date: string;
          body_md: string;
          mood_ref?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          date?: string;
          body_md?: string;
          mood_ref?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          id: string;
          user_id: string;
          level: string;
          period_start: string;
          period_end: string;
          capture: Json;
          review: Json;
          plan: Json;
          ai_summary: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          level: string;
          period_start: string;
          period_end: string;
          capture?: Json;
          review?: Json;
          plan?: Json;
          ai_summary?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          level?: string;
          period_start?: string;
          period_end?: string;
          capture?: Json;
          review?: Json;
          plan?: Json;
          ai_summary?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      metrics_daily: {
        Row: {
          id: string;
          user_id: string;
          date: string;
          key: string;
          value: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          date: string;
          key: string;
          value: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          date?: string;
          key?: string;
          value?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      reminders: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          body: string | null;
          channel: string;
          schedule_cron: string;
          next_run_at: string | null;
          timezone: string;
          active: boolean;
          payload: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          body?: string | null;
          channel?: string;
          schedule_cron: string;
          next_run_at?: string | null;
          timezone?: string;
          active?: boolean;
          payload?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          body?: string | null;
          channel?: string;
          schedule_cron?: string;
          next_run_at?: string | null;
          timezone?: string;
          active?: boolean;
          payload?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notification_log: {
        Row: {
          id: string;
          user_id: string;
          reminder_id: string | null;
          channel: string;
          status: string;
          sent_at: string;
          error: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          reminder_id?: string | null;
          channel: string;
          status: string;
          sent_at?: string;
          error?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          reminder_id?: string | null;
          channel?: string;
          status?: string;
          sent_at?: string;
          error?: string | null;
        };
        Relationships: [];
      };
      insights: {
        Row: {
          id: string;
          user_id: string;
          kind: string;
          payload: Json;
          computed_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          kind?: string;
          payload?: Json;
          computed_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          kind?: string;
          payload?: Json;
          computed_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          endpoint?: string;
          p256dh?: string;
          auth?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      google_tokens: {
        Row: {
          user_id: string;
          refresh_token: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          refresh_token: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          refresh_token?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      device_ingest_keys: {
        Row: {
          id: string;
          user_id: string;
          key_hash: string;
          label: string;
          last_used_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          key_hash: string;
          label: string;
          last_used_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          key_hash?: string;
          label?: string;
          last_used_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      compute_goal_progress: {
        Args: { g: string };
        Returns: number;
      };
      rollup_goal_progress: {
        Args: { start_goal: string };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];
