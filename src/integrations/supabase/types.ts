export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      calendar_feeds: {
        Row: {
          created_at: string
          id: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          token?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      change_history: {
        Row: {
          actor: string
          after_data: Json | null
          before_data: Json | null
          changed_at: string
          id: string
          oauth_client_id: string | null
          operation: string
          record_id: string
          restoration_id: string | null
          sequence: number
          table_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          after_data?: Json | null
          before_data?: Json | null
          changed_at?: string
          id?: string
          oauth_client_id?: string | null
          operation: string
          record_id: string
          restoration_id?: string | null
          sequence?: never
          table_name: string
          user_id: string
        }
        Update: {
          actor?: string
          after_data?: Json | null
          before_data?: Json | null
          changed_at?: string
          id?: string
          oauth_client_id?: string | null
          operation?: string
          record_id?: string
          restoration_id?: string | null
          sequence?: never
          table_name?: string
          user_id?: string
        }
        Relationships: []
      }
      change_history_coverage: {
        Row: {
          singleton: boolean
          started_at: string
        }
        ComputedFields: never
        Insert: {
          singleton?: boolean
          started_at?: string
        }
        Update: {
          singleton?: boolean
          started_at?: string
        }
        Relationships: []
      }
      day_marks: {
        Row: {
          created_at: string
          id: string
          mark_date: string
          mark_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mark_date: string
          mark_type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mark_date?: string
          mark_type?: string
          user_id?: string
        }
        Relationships: []
      }
      hospitals: {
        Row: {
          archived: boolean
          color: string
          created_at: string
          id: string
          name: string
          payment_day: number
          payment_delay: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          color?: string
          created_at?: string
          id?: string
          name: string
          payment_day?: number
          payment_delay?: number
          user_id: string
        }
        Update: {
          archived?: boolean
          color?: string
          created_at?: string
          id?: string
          name?: string
          payment_day?: number
          payment_delay?: number
          user_id?: string
        }
        Relationships: []
      }
      payments_received: {
        Row: {
          created_at: string
          hospital_id: string
          id: string
          month: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hospital_id: string
          id?: string
          month: string
          user_id: string
        }
        Update: {
          created_at?: string
          hospital_id?: string
          id?: string
          month?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_received_hospital_id_fkey"
            columns: ["hospital_id"]
            isOneToOne: false
            referencedRelation: "hospitals"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_goals: {
        Row: {
          amount: number
          created_at: string
          id: string
          month: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          id?: string
          month: string
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          month?: string
          user_id?: string
        }
        Relationships: []
      }
      shift_types: {
        Row: {
          archived: boolean
          base_amount: number
          created_at: string
          has_variable: boolean
          hospital_id: string | null
          hours: number | null
          id: string
          name: string
          start_time: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          base_amount?: number
          created_at?: string
          has_variable?: boolean
          hospital_id?: string | null
          hours?: number | null
          id?: string
          name: string
          start_time?: string | null
          user_id: string
        }
        Update: {
          archived?: boolean
          base_amount?: number
          created_at?: string
          has_variable?: boolean
          hospital_id?: string | null
          hours?: number | null
          id?: string
          name?: string
          start_time?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_types_hospital_id_fkey"
            columns: ["hospital_id"]
            isOneToOne: false
            referencedRelation: "hospitals"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          base_amount: number
          created_at: string
          end_time: string
          hospital_id: string
          id: string
          is_pending: boolean
          notes: string | null
          shift_date: string
          shift_period: string | null
          shift_type_id: string
          start_time: string
          user_id: string
          variable_amount: number
        }
        ComputedFields: never
        Insert: {
          base_amount?: number
          created_at?: string
          end_time: string
          hospital_id: string
          id?: string
          is_pending?: boolean
          notes?: string | null
          shift_date: string
          shift_period?: string | null
          shift_type_id: string
          start_time: string
          user_id: string
          variable_amount?: number
        }
        Update: {
          base_amount?: number
          created_at?: string
          end_time?: string
          hospital_id?: string
          id?: string
          is_pending?: boolean
          notes?: string | null
          shift_date?: string
          shift_period?: string | null
          shift_type_id?: string
          start_time?: string
          user_id?: string
          variable_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "shifts_hospital_id_fkey"
            columns: ["hospital_id"]
            isOneToOne: false
            referencedRelation: "hospitals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_shift_type_id_fkey"
            columns: ["shift_type_id"]
            isOneToOne: false
            referencedRelation: "shift_types"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      change_history_started_at: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      preview_account_restore: { Args: { target_at: string }; Returns: Json }
      restore_account_state: {
        Args: {
          confirmed: boolean
          expected_latest_id: string
          target_at: string
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
