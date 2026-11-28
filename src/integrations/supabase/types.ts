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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      apishort_health: {
        Row: {
          http_status: number | null
          limit_count: number | null
          observed_at: string
          remaining_count: number | null
          reset_at: string | null
          scope_id: string
          status: string
          used_count: number | null
        }
        Insert: {
          http_status?: number | null
          limit_count?: number | null
          observed_at?: string
          remaining_count?: number | null
          reset_at?: string | null
          scope_id: string
          status: string
          used_count?: number | null
        }
        Update: {
          http_status?: number | null
          limit_count?: number | null
          observed_at?: string
          remaining_count?: number | null
          reset_at?: string | null
          scope_id?: string
          status?: string
          used_count?: number | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          api_visible: boolean
          episode_cost: number
          id: number
          logo_url: string
          manual_visible: boolean
        }
        Insert: {
          api_visible?: boolean
          episode_cost?: number
          id?: number
          logo_url?: string
          manual_visible?: boolean
        }
        Update: {
          api_visible?: boolean
          episode_cost?: number
          id?: number
          logo_url?: string
          manual_visible?: boolean
        }
        Relationships: []
      }
      episode_unlocks: {
        Row: {
          episode_id: string
          unlocked_at: string
          user_id: string
        }
        Insert: {
          episode_id: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          episode_id?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "episode_unlocks_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
        ]
      }
      episodes: {
        Row: {
          created_at: string
          id: string
          is_free: boolean
          number: number
          season_id: string | null
          series_id: string
          title: string
          video_url: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_free?: boolean
          number: number
          season_id?: string | null
          series_id: string
          title?: string
          video_url?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_free?: boolean
          number?: number
          season_id?: string | null
          series_id?: string
          title?: string
          video_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "episodes_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          benefits: string
          cta_label: string
          days: number
          description: string
          id: string
          is_active: boolean
          name: string
          payment_url: string
          price_label: string
          scope: string
          sort_order: number
        }
        Insert: {
          benefits?: string
          cta_label?: string
          days: number
          description?: string
          id: string
          is_active?: boolean
          name: string
          payment_url?: string
          price_label?: string
          scope: string
          sort_order?: number
        }
        Update: {
          benefits?: string
          cta_label?: string
          days?: number
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          payment_url?: string
          price_label?: string
          scope?: string
          sort_order?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          coins: number
          created_at: string
          display_name: string | null
          id: string
          referral_code: string
          referred_by: string | null
          vip_afro_until: string | null
          vip_general_until: string | null
        }
        Insert: {
          coins?: number
          created_at?: string
          display_name?: string | null
          id: string
          referral_code: string
          referred_by?: string | null
          vip_afro_until?: string | null
          vip_general_until?: string | null
        }
        Update: {
          coins?: number
          created_at?: string
          display_name?: string | null
          id?: string
          referral_code?: string
          referred_by?: string | null
          vip_afro_until?: string | null
          vip_general_until?: string | null
        }
        Relationships: []
      }
      referral_settings: {
        Row: {
          coins_enabled: boolean
          coins_per_invite: number
          id: number
          vip_enabled: boolean
          vip_plan_id: string
          vip_threshold: number
        }
        Insert: {
          coins_enabled?: boolean
          coins_per_invite?: number
          id?: number
          vip_enabled?: boolean
          vip_plan_id?: string
          vip_threshold?: number
        }
        Update: {
          coins_enabled?: boolean
          coins_per_invite?: number
          id?: number
          vip_enabled?: boolean
          vip_plan_id?: string
          vip_threshold?: number
        }
        Relationships: [
          {
            foreignKeyName: "referral_settings_vip_plan_id_fkey"
            columns: ["vip_plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          referred_id: string
          referrer_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          referred_id: string
          referrer_id: string
        }
        Update: {
          created_at?: string
          id?: string
          referred_id?: string
          referrer_id?: string
        }
        Relationships: []
      }
      seasons: {
        Row: {
          id: string
          number: number
          series_id: string
          title: string
        }
        Insert: {
          id?: string
          number: number
          series_id: string
          title?: string
        }
        Update: {
          id?: string
          number?: number
          series_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "seasons_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
        ]
      }
      series: {
        Row: {
          category: string
          created_at: string
          download_enabled: boolean
          episode_count: number
          external_id: string | null
          has_seasons: boolean
          id: string
          is_published: boolean
          poster_url: string
          provider: string | null
          source: string
          synopsis: string
          title: string
        }
        Insert: {
          category?: string
          created_at?: string
          download_enabled?: boolean
          episode_count?: number
          external_id?: string | null
          has_seasons?: boolean
          id?: string
          is_published?: boolean
          poster_url?: string
          provider?: string | null
          source: string
          synopsis?: string
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          download_enabled?: boolean
          episode_count?: number
          external_id?: string | null
          has_seasons?: boolean
          id?: string
          is_published?: boolean
          poster_url?: string
          provider?: string | null
          source?: string
          synopsis?: string
          title?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vip_subscriptions: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          plan_id: string
          source: string
          starts_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          plan_id: string
          source?: string
          starts_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          plan_id?: string
          source?: string
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vip_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_exists: { Args: never; Returns: boolean }
      apply_referral: { Args: { _code: string }; Returns: boolean }
      claim_first_admin: { Args: never; Returns: boolean }
      delete_series: { Args: { _series_id: string }; Returns: undefined }
      episode_access: { Args: { _episode_id: string }; Returns: boolean }
      grant_plan: { Args: { _plan_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      import_apishort_series: {
        Args: { _episodes: Json; _series: Json }
        Returns: string
      }
      series_visible: { Args: { _series_id: string }; Returns: boolean }
      spend_coins: { Args: { _amount: number }; Returns: number }
      unlock_episode: { Args: { _episode_id: string }; Returns: number }
      watch_episodes: {
        Args: { _series_id: string }
        Returns: {
          id: string
          is_free: boolean
          number: number
          season_id: string
          title: string
          video_url: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
