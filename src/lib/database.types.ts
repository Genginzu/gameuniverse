export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      achievement_catalog: {
        Row: {
          category: string;
          created_at: string;
          description_en: string;
          description_fr: string;
          icon: string;
          id: string;
          key: string;
          name_en: string;
          name_fr: string;
          sort_order: number;
          threshold: number;
          tier: string;
          xp_value: number;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          description_en: string;
          description_fr: string;
          icon: string;
          id?: string;
          key: string;
          name_en: string;
          name_fr: string;
          sort_order?: number;
          threshold: number;
          tier: string;
          xp_value: number;
        };
        Update: {
          category?: string;
          created_at?: string;
          description_en?: string;
          description_fr?: string;
          icon?: string;
          id?: string;
          key?: string;
          name_en?: string;
          name_fr?: string;
          sort_order?: number;
          threshold?: number;
          tier?: string;
          xp_value?: number;
        };
        Relationships: [];
      };
      admin_settings: {
        Row: {
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: NonNullable<Json>;
        };
        Update: {
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      character_character_roles: {
        Row: {
          character_id: string;
          role_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          role_id: string;
        };
        Update: {
          character_id?: string;
          role_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_character_roles_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_character_roles_role_id_fkey";
            columns: ["role_id"];
            isOneToOne: false;
            referencedRelation: "character_roles";
            referencedColumns: ["id"];
          },
        ];
      };
      character_comments: {
        Row: {
          character_id: string;
          content: string;
          created_at: string;
          id: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          content: string;
          created_at?: string;
          id?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          character_id?: string;
          content?: string;
          created_at?: string;
          id?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "character_comments_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      character_favorites: {
        Row: {
          character_id: string;
          created_at: string | null;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string | null;
          id?: string;
          user_id: string;
        };
        Update: {
          character_id?: string;
          created_at?: string | null;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_favorites_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      character_bulk_import_attempts: {
        Row: {
          attempted_at: string;
          character_id: string;
          field: string;
        };
        ComputedFields: never;
        Insert: {
          attempted_at?: string;
          character_id: string;
          field: string;
        };
        Update: {
          attempted_at?: string;
          character_id?: string;
          field?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_bulk_import_attempts_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      character_field_overrides: {
        Row: {
          character_id: string;
          field_name: string;
          id: string;
          overridden_at: string;
          overridden_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          field_name: string;
          id?: string;
          overridden_at?: string;
          overridden_by?: string | null;
        };
        Update: {
          character_id?: string;
          field_name?: string;
          id?: string;
          overridden_at?: string;
          overridden_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "character_field_overrides_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      character_games: {
        Row: {
          character_id: string;
          created_at: string | null;
          game_id: string;
          is_primary: boolean | null;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string | null;
          game_id: string;
          is_primary?: boolean | null;
        };
        Update: {
          character_id?: string;
          created_at?: string | null;
          game_id?: string;
          is_primary?: boolean | null;
        };
        Relationships: [
          {
            foreignKeyName: "character_games_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_games_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      character_media: {
        Row: {
          alt_text: string | null;
          character_id: string;
          created_at: string | null;
          description: string | null;
          display_order: number | null;
          id: string;
          is_featured: boolean | null;
          thumbnail_url: string | null;
          title: string | null;
          type: string;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          alt_text?: string | null;
          character_id: string;
          created_at?: string | null;
          description?: string | null;
          display_order?: number | null;
          id?: string;
          is_featured?: boolean | null;
          thumbnail_url?: string | null;
          title?: string | null;
          type: string;
          url: string;
        };
        Update: {
          alt_text?: string | null;
          character_id?: string;
          created_at?: string | null;
          description?: string | null;
          display_order?: number | null;
          id?: string;
          is_featured?: boolean | null;
          thumbnail_url?: string | null;
          title?: string | null;
          type?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_media_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      character_relationships: {
        Row: {
          character_id: string;
          created_at: string | null;
          description: string | null;
          id: string;
          related_character_id: string;
          relationship_type: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string | null;
          description?: string | null;
          id?: string;
          related_character_id: string;
          relationship_type: string;
        };
        Update: {
          character_id?: string;
          created_at?: string | null;
          description?: string | null;
          id?: string;
          related_character_id?: string;
          relationship_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_relationships_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_relationships_related_character_id_fkey";
            columns: ["related_character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      character_role_translations: {
        Row: {
          description: string | null;
          id: string;
          language_code: string;
          name: string;
          role_id: string;
        };
        ComputedFields: never;
        Insert: {
          description?: string | null;
          id?: string;
          language_code: string;
          name: string;
          role_id: string;
        };
        Update: {
          description?: string | null;
          id?: string;
          language_code?: string;
          name?: string;
          role_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_role_translations_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "character_role_translations_role_id_fkey";
            columns: ["role_id"];
            isOneToOne: false;
            referencedRelation: "character_roles";
            referencedColumns: ["id"];
          },
        ];
      };
      character_roles: {
        Row: {
          created_at: string | null;
          id: string;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          slug: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          slug?: string;
        };
        Relationships: [];
      };
      character_translations: {
        Row: {
          biography: string | null;
          character_id: string;
          description: string | null;
          id: string;
          language_code: string;
          name: string;
          role: string | null;
          weapons: string | null;
        };
        ComputedFields: never;
        Insert: {
          biography?: string | null;
          character_id: string;
          description?: string | null;
          id?: string;
          language_code: string;
          name: string;
          role?: string | null;
          weapons?: string | null;
        };
        Update: {
          biography?: string | null;
          character_id?: string;
          description?: string | null;
          id?: string;
          language_code?: string;
          name?: string;
          role?: string | null;
          weapons?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "character_translations_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_translations_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
        ];
      };
      characters: {
        Row: {
          background_color: string | null;
          background_image: string | null;
          created_at: string | null;
          gender_id: string | null;
          id: string;
          igdb_id: number | null;
          main_image: string | null;
          slug: string;
          species_id: string | null;
          updated_at: string | null;
          view_count: number;
        };
        ComputedFields: never;
        Insert: {
          background_color?: string | null;
          background_image?: string | null;
          created_at?: string | null;
          gender_id?: string | null;
          id?: string;
          igdb_id?: number | null;
          main_image?: string | null;
          slug: string;
          species_id?: string | null;
          updated_at?: string | null;
          view_count?: number;
        };
        Update: {
          background_color?: string | null;
          background_image?: string | null;
          created_at?: string | null;
          gender_id?: string | null;
          id?: string;
          igdb_id?: number | null;
          main_image?: string | null;
          slug?: string;
          species_id?: string | null;
          updated_at?: string | null;
          view_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "characters_gender_id_fkey";
            columns: ["gender_id"];
            isOneToOne: false;
            referencedRelation: "genders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "characters_species_id_fkey";
            columns: ["species_id"];
            isOneToOne: false;
            referencedRelation: "species";
            referencedColumns: ["id"];
          },
        ];
      };
      coach_availabilities: {
        Row: {
          coach_id: string;
          created_at: string | null;
          day_of_week: number;
          end_time: string;
          id: string;
          is_active: boolean | null;
          is_recurring: boolean | null;
          specific_date: string | null;
          start_time: string;
          timezone: string;
        };
        ComputedFields: never;
        Insert: {
          coach_id: string;
          created_at?: string | null;
          day_of_week: number;
          end_time: string;
          id?: string;
          is_active?: boolean | null;
          is_recurring?: boolean | null;
          specific_date?: string | null;
          start_time: string;
          timezone?: string;
        };
        Update: {
          coach_id?: string;
          created_at?: string | null;
          day_of_week?: number;
          end_time?: string;
          id?: string;
          is_active?: boolean | null;
          is_recurring?: boolean | null;
          specific_date?: string | null;
          start_time?: string;
          timezone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coach_availabilities_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "coach_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      coach_games: {
        Row: {
          coach_id: string;
          created_at: string | null;
          game_id: string;
          hours_experience: number | null;
          id: string;
          is_active: boolean | null;
          rank_level: string | null;
          specialties: string[] | null;
        };
        ComputedFields: never;
        Insert: {
          coach_id: string;
          created_at?: string | null;
          game_id: string;
          hours_experience?: number | null;
          id?: string;
          is_active?: boolean | null;
          rank_level?: string | null;
          specialties?: string[] | null;
        };
        Update: {
          coach_id?: string;
          created_at?: string | null;
          game_id?: string;
          hours_experience?: number | null;
          id?: string;
          is_active?: boolean | null;
          rank_level?: string | null;
          specialties?: string[] | null;
        };
        Relationships: [
          {
            foreignKeyName: "coach_games_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "coach_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coach_games_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      coach_pricing: {
        Row: {
          coach_game_id: string;
          created_at: string | null;
          duration_minutes: number;
          id: string;
          is_active: boolean | null;
          price_amount: number;
          price_currency: string | null;
          session_type: string;
        };
        ComputedFields: never;
        Insert: {
          coach_game_id: string;
          created_at?: string | null;
          duration_minutes?: number;
          id?: string;
          is_active?: boolean | null;
          price_amount: number;
          price_currency?: string | null;
          session_type: string;
        };
        Update: {
          coach_game_id?: string;
          created_at?: string | null;
          duration_minutes?: number;
          id?: string;
          is_active?: boolean | null;
          price_amount?: number;
          price_currency?: string | null;
          session_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coach_pricing_coach_game_id_fkey";
            columns: ["coach_game_id"];
            isOneToOne: false;
            referencedRelation: "coach_games";
            referencedColumns: ["id"];
          },
        ];
      };
      coach_profiles: {
        Row: {
          average_rating: number | null;
          bio: string | null;
          cancellation_policy: Json | null;
          created_at: string | null;
          experience: string | null;
          id: string;
          is_active: boolean | null;
          is_suspended: boolean;
          is_verified: boolean | null;
          languages: string[] | null;
          player_id: string;
          stripe_account_id: string | null;
          stripe_onboarding_complete: boolean;
          suspended_at: string | null;
          suspended_reason: string | null;
          total_reviews: number | null;
          total_sessions: number | null;
          verified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          average_rating?: number | null;
          bio?: string | null;
          cancellation_policy?: Json | null;
          created_at?: string | null;
          experience?: string | null;
          id?: string;
          is_active?: boolean | null;
          is_suspended?: boolean;
          is_verified?: boolean | null;
          languages?: string[] | null;
          player_id: string;
          stripe_account_id?: string | null;
          stripe_onboarding_complete?: boolean;
          suspended_at?: string | null;
          suspended_reason?: string | null;
          total_reviews?: number | null;
          total_sessions?: number | null;
          verified_at?: string | null;
        };
        Update: {
          average_rating?: number | null;
          bio?: string | null;
          cancellation_policy?: Json | null;
          created_at?: string | null;
          experience?: string | null;
          id?: string;
          is_active?: boolean | null;
          is_suspended?: boolean;
          is_verified?: boolean | null;
          languages?: string[] | null;
          player_id?: string;
          stripe_account_id?: string | null;
          stripe_onboarding_complete?: boolean;
          suspended_at?: string | null;
          suspended_reason?: string | null;
          total_reviews?: number | null;
          total_sessions?: number | null;
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "coach_profiles_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      coaching_disputes: {
        Row: {
          admin_notes: string | null;
          created_at: string | null;
          description: string | null;
          id: string;
          reason: string;
          reported_id: string;
          reporter_id: string;
          resolved_at: string | null;
          resolved_by: string | null;
          session_id: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          admin_notes?: string | null;
          created_at?: string | null;
          description?: string | null;
          id?: string;
          reason: string;
          reported_id: string;
          reporter_id: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          session_id?: string | null;
          status?: string;
        };
        Update: {
          admin_notes?: string | null;
          created_at?: string | null;
          description?: string | null;
          id?: string;
          reason?: string;
          reported_id?: string;
          reporter_id?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          session_id?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coaching_disputes_reported_id_fkey";
            columns: ["reported_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coaching_disputes_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coaching_disputes_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coaching_disputes_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "coaching_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      coaching_reviews: {
        Row: {
          coach_id: string;
          coach_responded_at: string | null;
          coach_response: string | null;
          comment: string | null;
          created_at: string | null;
          id: string;
          rating: number;
          session_id: string;
          student_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          coach_id: string;
          coach_responded_at?: string | null;
          coach_response?: string | null;
          comment?: string | null;
          created_at?: string | null;
          id?: string;
          rating: number;
          session_id: string;
          student_id?: string | null;
        };
        Update: {
          coach_id?: string;
          coach_responded_at?: string | null;
          coach_response?: string | null;
          comment?: string | null;
          created_at?: string | null;
          id?: string;
          rating?: number;
          session_id?: string;
          student_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "coaching_reviews_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "coach_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coaching_reviews_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: true;
            referencedRelation: "coaching_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coaching_reviews_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      coaching_sessions: {
        Row: {
          cancellation_reason: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          coach_id: string | null;
          coach_payout: number | null;
          conversation_id: string | null;
          created_at: string | null;
          duration_minutes: number;
          game_id: string;
          id: string;
          payment_amount: number | null;
          payment_status: string;
          platform_fee: number | null;
          pricing_id: string | null;
          refund_amount: number | null;
          scheduled_at: string;
          status: string;
          student_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          coach_id?: string | null;
          coach_payout?: number | null;
          conversation_id?: string | null;
          created_at?: string | null;
          duration_minutes?: number;
          game_id: string;
          id?: string;
          payment_amount?: number | null;
          payment_status?: string;
          platform_fee?: number | null;
          pricing_id?: string | null;
          refund_amount?: number | null;
          scheduled_at: string;
          status?: string;
          student_id?: string | null;
        };
        Update: {
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          coach_id?: string | null;
          coach_payout?: number | null;
          conversation_id?: string | null;
          created_at?: string | null;
          duration_minutes?: number;
          game_id?: string;
          id?: string;
          payment_amount?: number | null;
          payment_status?: string;
          platform_fee?: number | null;
          pricing_id?: string | null;
          refund_amount?: number | null;
          scheduled_at?: string;
          status?: string;
          student_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "coaching_sessions_cancelled_by_fkey";
            columns: ["cancelled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coaching_sessions_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "coach_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coaching_sessions_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coaching_sessions_pricing_id_fkey";
            columns: ["pricing_id"];
            isOneToOne: false;
            referencedRelation: "coach_pricing";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coaching_sessions_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      coin_reward_config: {
        Row: {
          activity_type: string;
          amount: number;
          cooldown_seconds: number | null;
          daily_cap: number | null;
          enabled: boolean;
        };
        ComputedFields: never;
        Insert: {
          activity_type: string;
          amount: number;
          cooldown_seconds?: number | null;
          daily_cap?: number | null;
          enabled?: boolean;
        };
        Update: {
          activity_type?: string;
          amount?: number;
          cooldown_seconds?: number | null;
          daily_cap?: number | null;
          enabled?: boolean;
        };
        Relationships: [];
      };
      coin_transactions: {
        Row: {
          activity_type: string | null;
          amount: number;
          balance_after: number;
          created_at: string;
          description: string | null;
          id: string;
          ledger_key: string | null;
          player_id: string;
          reference_id: string | null;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          activity_type?: string | null;
          amount: number;
          balance_after: number;
          created_at?: string;
          description?: string | null;
          id?: string;
          ledger_key?: string | null;
          player_id: string;
          reference_id?: string | null;
          type: string;
        };
        Update: {
          activity_type?: string | null;
          amount?: number;
          balance_after?: number;
          created_at?: string;
          description?: string | null;
          id?: string;
          ledger_key?: string | null;
          player_id?: string;
          reference_id?: string | null;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coin_transactions_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      communities: {
        Row: {
          created_at: string;
          description: string | null;
          game_id: string | null;
          genre_id: string | null;
          id: string;
          image_url: string | null;
          name: string;
          owner_id: string;
          slug: string;
          updated_at: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          game_id?: string | null;
          genre_id?: string | null;
          id?: string;
          image_url?: string | null;
          name: string;
          owner_id: string;
          slug: string;
          updated_at?: string;
          visibility?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          game_id?: string | null;
          genre_id?: string | null;
          id?: string;
          image_url?: string | null;
          name?: string;
          owner_id?: string;
          slug?: string;
          updated_at?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "communities_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "communities_genre_id_fkey";
            columns: ["genre_id"];
            isOneToOne: false;
            referencedRelation: "genres";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "communities_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      community_members: {
        Row: {
          community_id: string;
          id: string;
          joined_at: string;
          player_id: string;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          community_id: string;
          id?: string;
          joined_at?: string;
          player_id: string;
          role?: string;
        };
        Update: {
          community_id?: string;
          id?: string;
          joined_at?: string;
          player_id?: string;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_members_community_id_fkey";
            columns: ["community_id"];
            isOneToOne: false;
            referencedRelation: "communities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_members_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      community_posts: {
        Row: {
          author_id: string | null;
          community_id: string;
          content: string;
          created_at: string;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          community_id: string;
          content: string;
          created_at?: string;
          id?: string;
          updated_at?: string;
        };
        Update: {
          author_id?: string | null;
          community_id?: string;
          content?: string;
          created_at?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "community_posts_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_posts_community_id_fkey";
            columns: ["community_id"];
            isOneToOne: false;
            referencedRelation: "communities";
            referencedColumns: ["id"];
          },
        ];
      };
      companies: {
        Row: {
          company_type: string;
          created_at: string | null;
          founded_year: number | null;
          headquarters: string | null;
          id: string;
          is_active: boolean | null;
          logo_url: string | null;
          name: string;
          slug: string;
          updated_at: string | null;
          website_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          company_type?: string;
          created_at?: string | null;
          founded_year?: number | null;
          headquarters?: string | null;
          id?: string;
          is_active?: boolean | null;
          logo_url?: string | null;
          name: string;
          slug: string;
          updated_at?: string | null;
          website_url?: string | null;
        };
        Update: {
          company_type?: string;
          created_at?: string | null;
          founded_year?: number | null;
          headquarters?: string | null;
          id?: string;
          is_active?: boolean | null;
          logo_url?: string | null;
          name?: string;
          slug?: string;
          updated_at?: string | null;
          website_url?: string | null;
        };
        Relationships: [];
      };
      company_translations: {
        Row: {
          company_id: string | null;
          description: string | null;
          id: string;
          language_code: string | null;
        };
        ComputedFields: never;
        Insert: {
          company_id?: string | null;
          description?: string | null;
          id?: string;
          language_code?: string | null;
        };
        Update: {
          company_id?: string | null;
          description?: string | null;
          id?: string;
          language_code?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "company_translations_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "company_translations_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
        ];
      };
      content_descriptor_translations: {
        Row: {
          content_descriptor_id: string | null;
          description: string | null;
          id: string;
          language_code: string | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          content_descriptor_id?: string | null;
          description?: string | null;
          id?: string;
          language_code?: string | null;
          name: string;
        };
        Update: {
          content_descriptor_id?: string | null;
          description?: string | null;
          id?: string;
          language_code?: string | null;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "content_descriptor_translations_content_descriptor_id_fkey";
            columns: ["content_descriptor_id"];
            isOneToOne: false;
            referencedRelation: "content_descriptors";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_descriptor_translations_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
        ];
      };
      content_descriptors: {
        Row: {
          code: string;
          created_at: string | null;
          icon_url: string | null;
          id: string;
          rating_system_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string | null;
          icon_url?: string | null;
          id?: string;
          rating_system_id?: string | null;
        };
        Update: {
          code?: string;
          created_at?: string | null;
          icon_url?: string | null;
          id?: string;
          rating_system_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "content_descriptors_rating_system_id_fkey";
            columns: ["rating_system_id"];
            isOneToOne: false;
            referencedRelation: "rating_systems";
            referencedColumns: ["id"];
          },
        ];
      };
      content_reports: {
        Row: {
          action_taken: string | null;
          content_id: string;
          content_type: string;
          created_at: string;
          description: string | null;
          id: string;
          reason: string;
          reporter_id: string;
          resolved_at: string | null;
          resolved_by: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          action_taken?: string | null;
          content_id: string;
          content_type: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          reason: string;
          reporter_id: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
        };
        Update: {
          action_taken?: string | null;
          content_id?: string;
          content_type?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          reason?: string;
          reporter_id?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "content_reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_reports_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          created_at: string | null;
          id: string;
          participant_1: string | null;
          participant_2: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          participant_1?: string | null;
          participant_2?: string | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          participant_1?: string | null;
          participant_2?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_participant_1_fkey";
            columns: ["participant_1"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_participant_2_fkey";
            columns: ["participant_2"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      esport_matches: {
        Row: {
          begin_at: string | null;
          created_at: string;
          end_at: string | null;
          game: string | null;
          id: string;
          match_type: string | null;
          name: string;
          number_of_games: number | null;
          opponent1_id: string | null;
          opponent1_score: number | null;
          opponent2_id: string | null;
          opponent2_score: number | null;
          pandascore_id: number | null;
          status: string;
          streams: Json | null;
          tournament_id: string | null;
          updated_at: string;
          winner_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          begin_at?: string | null;
          created_at?: string;
          end_at?: string | null;
          game?: string | null;
          id?: string;
          match_type?: string | null;
          name: string;
          number_of_games?: number | null;
          opponent1_id?: string | null;
          opponent1_score?: number | null;
          opponent2_id?: string | null;
          opponent2_score?: number | null;
          pandascore_id?: number | null;
          status?: string;
          streams?: Json | null;
          tournament_id?: string | null;
          updated_at?: string;
          winner_id?: string | null;
        };
        Update: {
          begin_at?: string | null;
          created_at?: string;
          end_at?: string | null;
          game?: string | null;
          id?: string;
          match_type?: string | null;
          name?: string;
          number_of_games?: number | null;
          opponent1_id?: string | null;
          opponent1_score?: number | null;
          opponent2_id?: string | null;
          opponent2_score?: number | null;
          pandascore_id?: number | null;
          status?: string;
          streams?: Json | null;
          tournament_id?: string | null;
          updated_at?: string;
          winner_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "esport_matches_opponent1_id_fkey";
            columns: ["opponent1_id"];
            isOneToOne: false;
            referencedRelation: "esport_teams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "esport_matches_opponent2_id_fkey";
            columns: ["opponent2_id"];
            isOneToOne: false;
            referencedRelation: "esport_teams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "esport_matches_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "esport_tournaments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "esport_matches_winner_id_fkey";
            columns: ["winner_id"];
            isOneToOne: false;
            referencedRelation: "esport_teams";
            referencedColumns: ["id"];
          },
        ];
      };
      esport_player_team_history: {
        Row: {
          created_at: string;
          ended_at: string | null;
          id: string;
          player_id: string;
          started_at: string;
          team_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ended_at?: string | null;
          id?: string;
          player_id: string;
          started_at?: string;
          team_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          ended_at?: string | null;
          id?: string;
          player_id?: string;
          started_at?: string;
          team_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "esport_player_team_history_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "esport_players";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "esport_player_team_history_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "esport_teams";
            referencedColumns: ["id"];
          },
        ];
      };
      esport_players: {
        Row: {
          created_at: string;
          first_name: string | null;
          game: string | null;
          id: string;
          image_url: string | null;
          last_name: string | null;
          name: string;
          nationality: string | null;
          pandascore_id: number | null;
          role: string | null;
          slug: string;
          team_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          first_name?: string | null;
          game?: string | null;
          id?: string;
          image_url?: string | null;
          last_name?: string | null;
          name: string;
          nationality?: string | null;
          pandascore_id?: number | null;
          role?: string | null;
          slug: string;
          team_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          first_name?: string | null;
          game?: string | null;
          id?: string;
          image_url?: string | null;
          last_name?: string | null;
          name?: string;
          nationality?: string | null;
          pandascore_id?: number | null;
          role?: string | null;
          slug?: string;
          team_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "esport_players_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "esport_teams";
            referencedColumns: ["id"];
          },
        ];
      };
      esport_predictions: {
        Row: {
          amount: number;
          created_at: string;
          game: string;
          id: string;
          match_id: number;
          match_name: string;
          payout: number | null;
          player_id: string;
          predicted_winner_id: number;
          predicted_winner_name: string;
          resolved_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          game: string;
          id?: string;
          match_id: number;
          match_name: string;
          payout?: number | null;
          player_id: string;
          predicted_winner_id: number;
          predicted_winner_name: string;
          resolved_at?: string | null;
          status?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          game?: string;
          id?: string;
          match_id?: number;
          match_name?: string;
          payout?: number | null;
          player_id?: string;
          predicted_winner_id?: number;
          predicted_winner_name?: string;
          resolved_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "esport_predictions_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      esport_teams: {
        Row: {
          acronym: string | null;
          created_at: string;
          game: string | null;
          id: string;
          image_url: string | null;
          location: string | null;
          name: string;
          pandascore_id: number | null;
          slug: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          acronym?: string | null;
          created_at?: string;
          game?: string | null;
          id?: string;
          image_url?: string | null;
          location?: string | null;
          name: string;
          pandascore_id?: number | null;
          slug: string;
          updated_at?: string;
        };
        Update: {
          acronym?: string | null;
          created_at?: string;
          game?: string | null;
          id?: string;
          image_url?: string | null;
          location?: string | null;
          name?: string;
          pandascore_id?: number | null;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      esport_tournaments: {
        Row: {
          begin_at: string | null;
          created_at: string;
          end_at: string | null;
          game: string | null;
          id: string;
          league_image_url: string | null;
          league_name: string | null;
          name: string;
          pandascore_id: number | null;
          prizepool: string | null;
          serie_name: string | null;
          slug: string;
          tier: string | null;
          updated_at: string;
          winner_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          begin_at?: string | null;
          created_at?: string;
          end_at?: string | null;
          game?: string | null;
          id?: string;
          league_image_url?: string | null;
          league_name?: string | null;
          name: string;
          pandascore_id?: number | null;
          prizepool?: string | null;
          serie_name?: string | null;
          slug: string;
          tier?: string | null;
          updated_at?: string;
          winner_id?: string | null;
        };
        Update: {
          begin_at?: string | null;
          created_at?: string;
          end_at?: string | null;
          game?: string | null;
          id?: string;
          league_image_url?: string | null;
          league_name?: string | null;
          name?: string;
          pandascore_id?: number | null;
          prizepool?: string | null;
          serie_name?: string | null;
          slug?: string;
          tier?: string | null;
          updated_at?: string;
          winner_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "esport_tournaments_winner_id_fkey";
            columns: ["winner_id"];
            isOneToOne: false;
            referencedRelation: "esport_teams";
            referencedColumns: ["id"];
          },
        ];
      };
      fantasy_leagues: {
        Row: {
          budget_cap: number;
          created_at: string;
          game: string;
          id: string;
          max_players: number;
          name: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          budget_cap?: number;
          created_at?: string;
          game: string;
          id?: string;
          max_players?: number;
          name: string;
          status?: string;
        };
        Update: {
          budget_cap?: number;
          created_at?: string;
          game?: string;
          id?: string;
          max_players?: number;
          name?: string;
          status?: string;
        };
        Relationships: [];
      };
      fantasy_scores: {
        Row: {
          breakdown: Json | null;
          created_at: string;
          id: string;
          match_day: string;
          points: number;
          team_id: string;
        };
        ComputedFields: never;
        Insert: {
          breakdown?: Json | null;
          created_at?: string;
          id?: string;
          match_day: string;
          points?: number;
          team_id: string;
        };
        Update: {
          breakdown?: Json | null;
          created_at?: string;
          id?: string;
          match_day?: string;
          points?: number;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fantasy_scores_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "fantasy_teams";
            referencedColumns: ["id"];
          },
        ];
      };
      fantasy_team_players: {
        Row: {
          added_at: string;
          id: string;
          pro_player_id: number;
          pro_player_name: string;
          purchase_price: number;
          team_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_at?: string;
          id?: string;
          pro_player_id: number;
          pro_player_name: string;
          purchase_price: number;
          team_id: string;
        };
        Update: {
          added_at?: string;
          id?: string;
          pro_player_id?: number;
          pro_player_name?: string;
          purchase_price?: number;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fantasy_team_players_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "fantasy_teams";
            referencedColumns: ["id"];
          },
        ];
      };
      fantasy_teams: {
        Row: {
          budget_remaining: number;
          created_at: string;
          id: string;
          league_id: string;
          name: string;
          player_id: string;
          total_points: number;
        };
        ComputedFields: never;
        Insert: {
          budget_remaining?: number;
          created_at?: string;
          id?: string;
          league_id: string;
          name: string;
          player_id: string;
          total_points?: number;
        };
        Update: {
          budget_remaining?: number;
          created_at?: string;
          id?: string;
          league_id?: string;
          name?: string;
          player_id?: string;
          total_points?: number;
        };
        Relationships: [
          {
            foreignKeyName: "fantasy_teams_league_id_fkey";
            columns: ["league_id"];
            isOneToOne: false;
            referencedRelation: "fantasy_leagues";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "fantasy_teams_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      franchise_translations: {
        Row: {
          description: string | null;
          franchise_id: string;
          language_code: string;
        };
        ComputedFields: never;
        Insert: {
          description?: string | null;
          franchise_id: string;
          language_code: string;
        };
        Update: {
          description?: string | null;
          franchise_id?: string;
          language_code?: string;
        };
        Relationships: [
          {
            foreignKeyName: "franchise_translations_franchise_id_fkey";
            columns: ["franchise_id"];
            isOneToOne: false;
            referencedRelation: "franchises";
            referencedColumns: ["id"];
          },
        ];
      };
      franchises: {
        Row: {
          created_at: string;
          id: string;
          igdb_id: number | null;
          name: string | null;
          slug: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          igdb_id?: number | null;
          name?: string | null;
          slug?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          igdb_id?: number | null;
          name?: string | null;
          slug?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      friendships: {
        Row: {
          created_at: string | null;
          id: string;
          receiver_id: string;
          sender_id: string;
          status: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          receiver_id: string;
          sender_id: string;
          status?: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          receiver_id?: string;
          sender_id?: string;
          status?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "friendships_receiver_id_fkey";
            columns: ["receiver_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "friendships_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      game_artwork: {
        Row: {
          alt_text: string | null;
          artwork_type: string | null;
          caption: string | null;
          created_at: string | null;
          display_order: number | null;
          game_id: string;
          id: string;
          is_featured: boolean | null;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          alt_text?: string | null;
          artwork_type?: string | null;
          caption?: string | null;
          created_at?: string | null;
          display_order?: number | null;
          game_id: string;
          id?: string;
          is_featured?: boolean | null;
          url: string;
        };
        Update: {
          alt_text?: string | null;
          artwork_type?: string | null;
          caption?: string | null;
          created_at?: string | null;
          display_order?: number | null;
          game_id?: string;
          id?: string;
          is_featured?: boolean | null;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_artwork_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_bulk_import_attempts: {
        Row: {
          attempted_at: string;
          field: string;
          game_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempted_at?: string;
          field: string;
          game_id: string;
        };
        Update: {
          attempted_at?: string;
          field?: string;
          game_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_bulk_import_attempts_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_collection_items: {
        Row: {
          added_at: string;
          collection_id: string;
          game_id: string;
          id: string;
          note: string | null;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          added_at?: string;
          collection_id: string;
          game_id: string;
          id?: string;
          note?: string | null;
          position?: number;
        };
        Update: {
          added_at?: string;
          collection_id?: string;
          game_id?: string;
          id?: string;
          note?: string | null;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "game_collection_items_collection_id_fkey";
            columns: ["collection_id"];
            isOneToOne: false;
            referencedRelation: "game_collections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_collection_items_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_collections: {
        Row: {
          cover_image_url: string | null;
          created_at: string;
          description: string | null;
          id: string;
          is_public: boolean | null;
          name: string;
          slug: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cover_image_url?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_public?: boolean | null;
          name: string;
          slug: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          cover_image_url?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_public?: boolean | null;
          name?: string;
          slug?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      game_companies: {
        Row: {
          company_id: string;
          created_at: string | null;
          game_id: string;
          id: string;
          is_primary: boolean | null;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string | null;
          game_id: string;
          id?: string;
          is_primary?: boolean | null;
          role: string;
        };
        Update: {
          company_id?: string;
          created_at?: string | null;
          game_id?: string;
          id?: string;
          is_primary?: boolean | null;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_companies_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_companies_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_dlc_extensions: {
        Row: {
          category: string;
          cover_image_url: string | null;
          created_at: string | null;
          display_order: number | null;
          game_id: string;
          id: string;
          igdb_id: number;
          name: string;
          release_date: string | null;
          slug: string | null;
          summary: string | null;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          cover_image_url?: string | null;
          created_at?: string | null;
          display_order?: number | null;
          game_id: string;
          id?: string;
          igdb_id: number;
          name: string;
          release_date?: string | null;
          slug?: string | null;
          summary?: string | null;
        };
        Update: {
          category?: string;
          cover_image_url?: string | null;
          created_at?: string | null;
          display_order?: number | null;
          game_id?: string;
          id?: string;
          igdb_id?: number;
          name?: string;
          release_date?: string | null;
          slug?: string | null;
          summary?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "game_dlc_extensions_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_engines: {
        Row: {
          created_at: string;
          id: string;
          igdb_id: number;
          name: string | null;
          slug: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          igdb_id: number;
          name?: string | null;
          slug?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          igdb_id?: number;
          name?: string | null;
          slug?: string | null;
        };
        Relationships: [];
      };
      game_field_overrides: {
        Row: {
          field_name: string;
          game_id: string;
          id: string;
          modified_at: string;
          modified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          field_name: string;
          game_id: string;
          id?: string;
          modified_at?: string;
          modified_by?: string | null;
        };
        Update: {
          field_name?: string;
          game_id?: string;
          id?: string;
          modified_at?: string;
          modified_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "game_field_overrides_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_franchises: {
        Row: {
          franchise_id: string;
          game_id: string;
        };
        ComputedFields: never;
        Insert: {
          franchise_id: string;
          game_id: string;
        };
        Update: {
          franchise_id?: string;
          game_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_franchises_franchise_id_fkey";
            columns: ["franchise_id"];
            isOneToOne: false;
            referencedRelation: "franchises";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_franchises_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_game_engines: {
        Row: {
          game_engine_id: string;
          game_id: string;
        };
        ComputedFields: never;
        Insert: {
          game_engine_id: string;
          game_id: string;
        };
        Update: {
          game_engine_id?: string;
          game_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_game_engines_game_engine_id_fkey";
            columns: ["game_engine_id"];
            isOneToOne: false;
            referencedRelation: "game_engines";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_game_engines_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_game_modes: {
        Row: {
          game_id: string;
          game_mode_id: string;
        };
        ComputedFields: never;
        Insert: {
          game_id: string;
          game_mode_id: string;
        };
        Update: {
          game_id?: string;
          game_mode_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_game_modes_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_game_modes_game_mode_id_fkey";
            columns: ["game_mode_id"];
            isOneToOne: false;
            referencedRelation: "game_modes";
            referencedColumns: ["id"];
          },
        ];
      };
      game_genres: {
        Row: {
          game_id: string;
          genre_id: string;
        };
        ComputedFields: never;
        Insert: {
          game_id: string;
          genre_id: string;
        };
        Update: {
          game_id?: string;
          genre_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_genres_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_genres_genre_id_fkey";
            columns: ["genre_id"];
            isOneToOne: false;
            referencedRelation: "genres";
            referencedColumns: ["id"];
          },
        ];
      };
      game_import_events: {
        Row: {
          created_at: string;
          game_id: string | null;
          id: string;
          igdb_id: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          game_id?: string | null;
          id?: string;
          igdb_id: number;
          user_id: string;
        };
        Update: {
          created_at?: string;
          game_id?: string | null;
          id?: string;
          igdb_id?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_import_events_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_keywords: {
        Row: {
          game_id: string;
          keyword_id: string;
        };
        ComputedFields: never;
        Insert: {
          game_id: string;
          keyword_id: string;
        };
        Update: {
          game_id?: string;
          keyword_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_keywords_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_keywords_keyword_id_fkey";
            columns: ["keyword_id"];
            isOneToOne: false;
            referencedRelation: "keywords";
            referencedColumns: ["id"];
          },
        ];
      };
      game_languages: {
        Row: {
          created_at: string | null;
          game_id: string;
          has_audio: boolean | null;
          has_interface: boolean | null;
          has_subtitles: boolean | null;
          id: string;
          language_code: string;
          language_name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          game_id: string;
          has_audio?: boolean | null;
          has_interface?: boolean | null;
          has_subtitles?: boolean | null;
          id?: string;
          language_code: string;
          language_name: string;
        };
        Update: {
          created_at?: string | null;
          game_id?: string;
          has_audio?: boolean | null;
          has_interface?: boolean | null;
          has_subtitles?: boolean | null;
          id?: string;
          language_code?: string;
          language_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_languages_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_modes: {
        Row: {
          created_at: string;
          id: string;
          igdb_id: number;
          name: string | null;
          slug: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          igdb_id: number;
          name?: string | null;
          slug?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          igdb_id?: number;
          name?: string | null;
          slug?: string | null;
        };
        Relationships: [];
      };
      game_multiplayer_modes: {
        Row: {
          campaign_coop: boolean;
          drop_in: boolean;
          game_id: string;
          id: string;
          igdb_platform_id: number | null;
          lan_coop: boolean;
          offline_coop: boolean;
          offline_coop_max: number | null;
          offline_max: number | null;
          online_coop: boolean;
          online_coop_max: number | null;
          online_max: number | null;
          splitscreen: boolean;
          splitscreen_online: boolean;
        };
        ComputedFields: never;
        Insert: {
          campaign_coop?: boolean;
          drop_in?: boolean;
          game_id: string;
          id?: string;
          igdb_platform_id?: number | null;
          lan_coop?: boolean;
          offline_coop?: boolean;
          offline_coop_max?: number | null;
          offline_max?: number | null;
          online_coop?: boolean;
          online_coop_max?: number | null;
          online_max?: number | null;
          splitscreen?: boolean;
          splitscreen_online?: boolean;
        };
        Update: {
          campaign_coop?: boolean;
          drop_in?: boolean;
          game_id?: string;
          id?: string;
          igdb_platform_id?: number | null;
          lan_coop?: boolean;
          offline_coop?: boolean;
          offline_coop_max?: number | null;
          offline_max?: number | null;
          online_coop?: boolean;
          online_coop_max?: number | null;
          online_max?: number | null;
          splitscreen?: boolean;
          splitscreen_online?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "game_multiplayer_modes_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_music: {
        Row: {
          composer: string | null;
          created_at: string;
          game_id: string;
          id: string;
          spotify_embed_url: string | null;
          updated_at: string;
          youtube_video_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          composer?: string | null;
          created_at?: string;
          game_id: string;
          id?: string;
          spotify_embed_url?: string | null;
          updated_at?: string;
          youtube_video_url?: string | null;
        };
        Update: {
          composer?: string | null;
          created_at?: string;
          game_id?: string;
          id?: string;
          spotify_embed_url?: string | null;
          updated_at?: string;
          youtube_video_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "game_music_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: true;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_platforms: {
        Row: {
          game_id: string;
          platform_id: string;
        };
        ComputedFields: never;
        Insert: {
          game_id: string;
          platform_id: string;
        };
        Update: {
          game_id?: string;
          platform_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_platforms_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_platforms_platform_id_fkey";
            columns: ["platform_id"];
            isOneToOne: false;
            referencedRelation: "platforms";
            referencedColumns: ["id"];
          },
        ];
      };
      game_player_perspectives: {
        Row: {
          game_id: string;
          player_perspective_id: string;
        };
        ComputedFields: never;
        Insert: {
          game_id: string;
          player_perspective_id: string;
        };
        Update: {
          game_id?: string;
          player_perspective_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_player_perspectives_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_player_perspectives_player_perspective_id_fkey";
            columns: ["player_perspective_id"];
            isOneToOne: false;
            referencedRelation: "player_perspectives";
            referencedColumns: ["id"];
          },
        ];
      };
      game_price_history: {
        Row: {
          currency: string;
          game_id: string;
          id: string;
          platform: string;
          price: number;
          recorded_at: string;
          store_id: string;
        };
        ComputedFields: never;
        Insert: {
          currency?: string;
          game_id: string;
          id?: string;
          platform: string;
          price: number;
          recorded_at?: string;
          store_id: string;
        };
        Update: {
          currency?: string;
          game_id?: string;
          id?: string;
          platform?: string;
          price?: number;
          recorded_at?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_price_history_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_price_history_store_id_fkey";
            columns: ["store_id"];
            isOneToOne: false;
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      game_prices: {
        Row: {
          created_at: string | null;
          currency: string;
          game_id: string;
          id: string;
          is_available: boolean | null;
          last_updated: string | null;
          platform: string;
          price: number;
          store_id: string;
          store_url: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          currency?: string;
          game_id: string;
          id?: string;
          is_available?: boolean | null;
          last_updated?: string | null;
          platform: string;
          price: number;
          store_id: string;
          store_url?: string | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          currency?: string;
          game_id?: string;
          id?: string;
          is_available?: boolean | null;
          last_updated?: string | null;
          platform?: string;
          price?: number;
          store_id?: string;
          store_url?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "game_prices_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_prices_store_id_fkey";
            columns: ["store_id"];
            isOneToOne: false;
            referencedRelation: "stores";
            referencedColumns: ["id"];
          },
        ];
      };
      game_rating_descriptors: {
        Row: {
          content_descriptor_id: string;
          game_rating_id: string;
        };
        ComputedFields: never;
        Insert: {
          content_descriptor_id: string;
          game_rating_id: string;
        };
        Update: {
          content_descriptor_id?: string;
          game_rating_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_rating_descriptors_content_descriptor_id_fkey";
            columns: ["content_descriptor_id"];
            isOneToOne: false;
            referencedRelation: "content_descriptors";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_rating_descriptors_game_rating_id_fkey";
            columns: ["game_rating_id"];
            isOneToOne: false;
            referencedRelation: "game_ratings";
            referencedColumns: ["id"];
          },
        ];
      };
      game_ratings: {
        Row: {
          assigned_date: string | null;
          created_at: string | null;
          game_id: string | null;
          id: string;
          is_primary: boolean | null;
          rating_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          assigned_date?: string | null;
          created_at?: string | null;
          game_id?: string | null;
          id?: string;
          is_primary?: boolean | null;
          rating_id?: string | null;
        };
        Update: {
          assigned_date?: string | null;
          created_at?: string | null;
          game_id?: string | null;
          id?: string;
          is_primary?: boolean | null;
          rating_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "game_ratings_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_ratings_rating_id_fkey";
            columns: ["rating_id"];
            isOneToOne: false;
            referencedRelation: "ratings";
            referencedColumns: ["id"];
          },
        ];
      };
      game_reviews: {
        Row: {
          content: string;
          created_at: string;
          game_id: string;
          id: string;
          negative_points: string[];
          positive_points: string[];
          rating: number;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          game_id: string;
          id?: string;
          negative_points?: string[];
          positive_points?: string[];
          rating: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          content?: string;
          created_at?: string;
          game_id?: string;
          id?: string;
          negative_points?: string[];
          positive_points?: string[];
          rating?: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "game_reviews_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_screenshots: {
        Row: {
          alt_text: string | null;
          caption: string | null;
          created_at: string | null;
          display_order: number | null;
          game_id: string;
          id: string;
          is_featured: boolean | null;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          alt_text?: string | null;
          caption?: string | null;
          created_at?: string | null;
          display_order?: number | null;
          game_id: string;
          id?: string;
          is_featured?: boolean | null;
          url: string;
        };
        Update: {
          alt_text?: string | null;
          caption?: string | null;
          created_at?: string | null;
          display_order?: number | null;
          game_id?: string;
          id?: string;
          is_featured?: boolean | null;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_screenshots_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_series: {
        Row: {
          game_id: string;
          series_id: string;
        };
        ComputedFields: never;
        Insert: {
          game_id: string;
          series_id: string;
        };
        Update: {
          game_id?: string;
          series_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_series_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_series_series_id_fkey";
            columns: ["series_id"];
            isOneToOne: false;
            referencedRelation: "series";
            referencedColumns: ["id"];
          },
        ];
      };
      game_sessions: {
        Row: {
          created_at: string;
          duration_minutes: number;
          ended_at: string;
          game_id: string;
          id: string;
          started_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_minutes?: number;
          ended_at: string;
          game_id: string;
          id?: string;
          started_at: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          duration_minutes?: number;
          ended_at?: string;
          game_id?: string;
          id?: string;
          started_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_sessions_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_similar_games: {
        Row: {
          created_at: string | null;
          display_order: number | null;
          game_id: string;
          id: string;
          similar_game_id: string | null;
          similar_igdb_id: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          display_order?: number | null;
          game_id: string;
          id?: string;
          similar_game_id?: string | null;
          similar_igdb_id: number;
        };
        Update: {
          created_at?: string | null;
          display_order?: number | null;
          game_id?: string;
          id?: string;
          similar_game_id?: string | null;
          similar_igdb_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: "game_similar_games_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_similar_games_similar_game_id_fkey";
            columns: ["similar_game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_themes: {
        Row: {
          game_id: string;
          theme_id: string;
        };
        ComputedFields: never;
        Insert: {
          game_id: string;
          theme_id: string;
        };
        Update: {
          game_id?: string;
          theme_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_themes_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_themes_theme_id_fkey";
            columns: ["theme_id"];
            isOneToOne: false;
            referencedRelation: "themes";
            referencedColumns: ["id"];
          },
        ];
      };
      game_translations: {
        Row: {
          description: string | null;
          game_id: string | null;
          id: string;
          language_code: string | null;
          storyline: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          description?: string | null;
          game_id?: string | null;
          id?: string;
          language_code?: string | null;
          storyline?: string | null;
          title: string;
        };
        Update: {
          description?: string | null;
          game_id?: string | null;
          id?: string;
          language_code?: string | null;
          storyline?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_translations_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "game_translations_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
        ];
      };
      game_version_translations: {
        Row: {
          created_at: string | null;
          description: string | null;
          game_version_id: string;
          id: string;
          language_code: string;
          title: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          description?: string | null;
          game_version_id: string;
          id?: string;
          language_code: string;
          title: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          description?: string | null;
          game_version_id?: string;
          id?: string;
          language_code?: string;
          title?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "game_version_translations_game_version_id_fkey";
            columns: ["game_version_id"];
            isOneToOne: false;
            referencedRelation: "game_versions";
            referencedColumns: ["id"];
          },
        ];
      };
      game_versions: {
        Row: {
          cover_image_url: string | null;
          created_at: string | null;
          description: string | null;
          display_order: number | null;
          game_id: string;
          id: string;
          igdb_id: number;
          version_title: string;
        };
        ComputedFields: never;
        Insert: {
          cover_image_url?: string | null;
          created_at?: string | null;
          description?: string | null;
          display_order?: number | null;
          game_id: string;
          id?: string;
          igdb_id: number;
          version_title: string;
        };
        Update: {
          cover_image_url?: string | null;
          created_at?: string | null;
          description?: string | null;
          display_order?: number | null;
          game_id?: string;
          id?: string;
          igdb_id?: number;
          version_title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_versions_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_videos: {
        Row: {
          created_at: string | null;
          description: string | null;
          display_order: number | null;
          duration_seconds: number | null;
          game_id: string;
          id: string;
          is_featured: boolean | null;
          thumbnail_url: string | null;
          title: string;
          url: string;
          video_type: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          description?: string | null;
          display_order?: number | null;
          duration_seconds?: number | null;
          game_id: string;
          id?: string;
          is_featured?: boolean | null;
          thumbnail_url?: string | null;
          title: string;
          url: string;
          video_type?: string | null;
        };
        Update: {
          created_at?: string | null;
          description?: string | null;
          display_order?: number | null;
          duration_seconds?: number | null;
          game_id?: string;
          id?: string;
          is_featured?: boolean | null;
          thumbnail_url?: string | null;
          title?: string;
          url?: string;
          video_type?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "game_videos_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_websites: {
        Row: {
          game_id: string;
          id: string;
          position: number;
          trusted: boolean;
          type_id: number | null;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          game_id: string;
          id?: string;
          position?: number;
          trusted?: boolean;
          type_id?: number | null;
          url: string;
        };
        Update: {
          game_id?: string;
          id?: string;
          position?: number;
          trusted?: boolean;
          type_id?: number | null;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_websites_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      games: {
        Row: {
          accent_color: string | null;
          background_color: string | null;
          background_image_url: string | null;
          cover_image_url: string | null;
          created_at: string | null;
          hybrid_popularity_score: number | null;
          id: string;
          igdb_franchises_synced_at: string | null;
          igdb_game_engines_synced_at: string | null;
          igdb_game_modes_synced_at: string | null;
          igdb_id: number | null;
          igdb_keywords_synced_at: string | null;
          igdb_multiplayer_modes_synced_at: string | null;
          igdb_player_perspectives_synced_at: string | null;
          igdb_pop_playing: number | null;
          igdb_pop_updated_at: string | null;
          igdb_pop_visits: number | null;
          igdb_pop_want_to_play: number | null;
          igdb_rating_synced_at: string | null;
          igdb_themes_synced_at: string | null;
          igdb_total_rating: number | null;
          igdb_total_rating_count: number | null;
          igdb_websites_synced_at: string | null;
          is_adult: boolean;
          is_esport: boolean;
          label_color: string | null;
          last_activity_at: string | null;
          last_synced_at: string | null;
          metascore: number | null;
          metascore_tbd: boolean;
          playtime_completely: number | null;
          playtime_hastily: number | null;
          playtime_normally: number | null;
          playtime_updated_at: string | null;
          popularity_score: number | null;
          release_date: string | null;
          slug: string;
          steam_appid: number | null;
          system_requirements: Json | null;
          text_color: string | null;
          trending_score: number;
          updated_at: string | null;
          view_count: number;
        };
        ComputedFields: never;
        Insert: {
          accent_color?: string | null;
          background_color?: string | null;
          background_image_url?: string | null;
          cover_image_url?: string | null;
          created_at?: string | null;
          hybrid_popularity_score?: number | null;
          id?: string;
          igdb_franchises_synced_at?: string | null;
          igdb_game_engines_synced_at?: string | null;
          igdb_game_modes_synced_at?: string | null;
          igdb_id?: number | null;
          igdb_keywords_synced_at?: string | null;
          igdb_multiplayer_modes_synced_at?: string | null;
          igdb_player_perspectives_synced_at?: string | null;
          igdb_pop_playing?: number | null;
          igdb_pop_updated_at?: string | null;
          igdb_pop_visits?: number | null;
          igdb_pop_want_to_play?: number | null;
          igdb_rating_synced_at?: string | null;
          igdb_themes_synced_at?: string | null;
          igdb_total_rating?: number | null;
          igdb_total_rating_count?: number | null;
          igdb_websites_synced_at?: string | null;
          is_adult?: boolean;
          is_esport?: boolean;
          label_color?: string | null;
          last_activity_at?: string | null;
          last_synced_at?: string | null;
          metascore?: number | null;
          metascore_tbd?: boolean;
          playtime_completely?: number | null;
          playtime_hastily?: number | null;
          playtime_normally?: number | null;
          playtime_updated_at?: string | null;
          popularity_score?: number | null;
          release_date?: string | null;
          slug: string;
          steam_appid?: number | null;
          system_requirements?: Json | null;
          text_color?: string | null;
          trending_score?: number;
          updated_at?: string | null;
          view_count?: number;
        };
        Update: {
          accent_color?: string | null;
          background_color?: string | null;
          background_image_url?: string | null;
          cover_image_url?: string | null;
          created_at?: string | null;
          hybrid_popularity_score?: number | null;
          id?: string;
          igdb_franchises_synced_at?: string | null;
          igdb_game_engines_synced_at?: string | null;
          igdb_game_modes_synced_at?: string | null;
          igdb_id?: number | null;
          igdb_keywords_synced_at?: string | null;
          igdb_multiplayer_modes_synced_at?: string | null;
          igdb_player_perspectives_synced_at?: string | null;
          igdb_pop_playing?: number | null;
          igdb_pop_updated_at?: string | null;
          igdb_pop_visits?: number | null;
          igdb_pop_want_to_play?: number | null;
          igdb_rating_synced_at?: string | null;
          igdb_themes_synced_at?: string | null;
          igdb_total_rating?: number | null;
          igdb_total_rating_count?: number | null;
          igdb_websites_synced_at?: string | null;
          is_adult?: boolean;
          is_esport?: boolean;
          label_color?: string | null;
          last_activity_at?: string | null;
          last_synced_at?: string | null;
          metascore?: number | null;
          metascore_tbd?: boolean;
          playtime_completely?: number | null;
          playtime_hastily?: number | null;
          playtime_normally?: number | null;
          playtime_updated_at?: string | null;
          popularity_score?: number | null;
          release_date?: string | null;
          slug?: string;
          steam_appid?: number | null;
          system_requirements?: Json | null;
          text_color?: string | null;
          trending_score?: number;
          updated_at?: string | null;
          view_count?: number;
        };
        Relationships: [];
      };
      gender_translations: {
        Row: {
          gender_id: string;
          id: string;
          language_code: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          gender_id: string;
          id?: string;
          language_code: string;
          name: string;
        };
        Update: {
          gender_id?: string;
          id?: string;
          language_code?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "gender_translations_gender_id_fkey";
            columns: ["gender_id"];
            isOneToOne: false;
            referencedRelation: "genders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gender_translations_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
        ];
      };
      genders: {
        Row: {
          created_at: string | null;
          id: string;
          igdb_id: number | null;
          slug: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          igdb_id?: number | null;
          slug: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          igdb_id?: number | null;
          slug?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      genre_translations: {
        Row: {
          description: string | null;
          genre_id: string | null;
          id: string;
          language_code: string | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          description?: string | null;
          genre_id?: string | null;
          id?: string;
          language_code?: string | null;
          name: string;
        };
        Update: {
          description?: string | null;
          genre_id?: string | null;
          id?: string;
          language_code?: string | null;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "genre_translations_genre_id_fkey";
            columns: ["genre_id"];
            isOneToOne: false;
            referencedRelation: "genres";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "genre_translations_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
        ];
      };
      genres: {
        Row: {
          created_at: string | null;
          id: string;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          slug: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          slug?: string;
        };
        Relationships: [];
      };
      group_invitations: {
        Row: {
          created_at: string;
          expires_at: string;
          group_id: string;
          id: string;
          invited_by: string;
          invited_email: string | null;
          invited_player_id: string | null;
          status: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at?: string;
          group_id: string;
          id?: string;
          invited_by: string;
          invited_email?: string | null;
          invited_player_id?: string | null;
          status?: string;
          token?: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          group_id?: string;
          id?: string;
          invited_by?: string;
          invited_email?: string | null;
          invited_player_id?: string | null;
          status?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_invitations_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_invitations_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_invitations_invited_player_id_fkey";
            columns: ["invited_player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_members: {
        Row: {
          group_id: string;
          id: string;
          joined_at: string;
          player_id: string;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          id?: string;
          joined_at?: string;
          player_id: string;
          role?: string;
        };
        Update: {
          group_id?: string;
          id?: string;
          joined_at?: string;
          player_id?: string;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_members_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_posts: {
        Row: {
          author_id: string | null;
          content: string;
          created_at: string;
          group_id: string;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          content: string;
          created_at?: string;
          group_id: string;
          id?: string;
          updated_at?: string;
        };
        Update: {
          author_id?: string | null;
          content?: string;
          created_at?: string;
          group_id?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_posts_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_posts_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      groups: {
        Row: {
          created_at: string;
          description: string | null;
          game_id: string | null;
          genre_id: string | null;
          id: string;
          image_url: string | null;
          name: string;
          owner_id: string;
          slug: string;
          updated_at: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          game_id?: string | null;
          genre_id?: string | null;
          id?: string;
          image_url?: string | null;
          name: string;
          owner_id: string;
          slug: string;
          updated_at?: string;
          visibility?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          game_id?: string | null;
          genre_id?: string | null;
          id?: string;
          image_url?: string | null;
          name?: string;
          owner_id?: string;
          slug?: string;
          updated_at?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "groups_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "groups_genre_id_fkey";
            columns: ["genre_id"];
            isOneToOne: false;
            referencedRelation: "genres";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "groups_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      home_showcase_items: {
        Row: {
          character_id: string | null;
          created_at: string;
          display_order: number;
          game_id: string | null;
          id: string;
          kind: string;
          library_status: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          character_id?: string | null;
          created_at?: string;
          display_order?: number;
          game_id?: string | null;
          id?: string;
          kind: string;
          library_status?: string | null;
          updated_at?: string;
        };
        Update: {
          character_id?: string | null;
          created_at?: string;
          display_order?: number;
          game_id?: string | null;
          id?: string;
          kind?: string;
          library_status?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "home_showcase_items_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: true;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "home_showcase_items_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: true;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      igdb_global_sync: {
        Row: {
          cover_image_id: string | null;
          created_at: string | null;
          id: number;
          igdb_id: number;
          is_artworks_synced: boolean | null;
          is_classifications_synced: boolean | null;
          is_colors_synced: boolean | null;
          is_enriched: boolean | null;
          is_languages_synced: boolean | null;
          is_metascore_synced: boolean | null;
          is_playtime_synced: boolean | null;
          is_popularity_synced: boolean | null;
          is_screenshots_synced: boolean | null;
          is_synced: boolean | null;
          is_versions_synced: boolean | null;
          is_videos_synced: boolean | null;
          matched_game_id: string | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          cover_image_id?: string | null;
          created_at?: string | null;
          id?: number;
          igdb_id: number;
          is_artworks_synced?: boolean | null;
          is_classifications_synced?: boolean | null;
          is_colors_synced?: boolean | null;
          is_enriched?: boolean | null;
          is_languages_synced?: boolean | null;
          is_metascore_synced?: boolean | null;
          is_playtime_synced?: boolean | null;
          is_popularity_synced?: boolean | null;
          is_screenshots_synced?: boolean | null;
          is_synced?: boolean | null;
          is_versions_synced?: boolean | null;
          is_videos_synced?: boolean | null;
          matched_game_id?: string | null;
          name: string;
        };
        Update: {
          cover_image_id?: string | null;
          created_at?: string | null;
          id?: number;
          igdb_id?: number;
          is_artworks_synced?: boolean | null;
          is_classifications_synced?: boolean | null;
          is_colors_synced?: boolean | null;
          is_enriched?: boolean | null;
          is_languages_synced?: boolean | null;
          is_metascore_synced?: boolean | null;
          is_playtime_synced?: boolean | null;
          is_popularity_synced?: boolean | null;
          is_screenshots_synced?: boolean | null;
          is_synced?: boolean | null;
          is_versions_synced?: boolean | null;
          is_videos_synced?: boolean | null;
          matched_game_id?: string | null;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "igdb_global_sync_matched_game_id_fkey";
            columns: ["matched_game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      igdb_webhook_events: {
        Row: {
          character_id: string | null;
          created_at: string;
          entity_type: string;
          error_message: string | null;
          event_type: string;
          field_diff: Json | null;
          game_id: string | null;
          id: string;
          igdb_id: number;
          list_priority: number;
          payload: NonNullable<Json>;
          payload_hash: string | null;
          processed_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          character_id?: string | null;
          created_at?: string;
          entity_type: string;
          error_message?: string | null;
          event_type: string;
          field_diff?: Json | null;
          game_id?: string | null;
          id?: string;
          igdb_id: number;
          list_priority?: never;
          payload?: NonNullable<Json>;
          payload_hash?: string | null;
          processed_at?: string | null;
          status?: string;
        };
        Update: {
          character_id?: string | null;
          created_at?: string;
          entity_type?: string;
          error_message?: string | null;
          event_type?: string;
          field_diff?: Json | null;
          game_id?: string | null;
          id?: string;
          igdb_id?: number;
          list_priority?: never;
          payload?: NonNullable<Json>;
          payload_hash?: string | null;
          processed_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "igdb_webhook_events_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "igdb_webhook_events_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      job_locks: {
        Row: {
          acquired_at: string;
          expires_at: string;
          name: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          acquired_at?: string;
          expires_at: string;
          name: string;
          token: string;
        };
        Update: {
          acquired_at?: string;
          expires_at?: string;
          name?: string;
          token?: string;
        };
        Relationships: [];
      };
      keywords: {
        Row: {
          created_at: string;
          id: string;
          igdb_id: number;
          name: string | null;
          slug: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          igdb_id: number;
          name?: string | null;
          slug?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          igdb_id?: number;
          name?: string | null;
          slug?: string | null;
        };
        Relationships: [];
      };
      languages: {
        Row: {
          code: string;
          is_default: boolean | null;
          name: string;
          native_name: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          is_default?: boolean | null;
          name: string;
          native_name: string;
        };
        Update: {
          code?: string;
          is_default?: boolean | null;
          name?: string;
          native_name?: string;
        };
        Relationships: [];
      };
      match_comments: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          match_id: string;
          match_source: string;
          player_id: string | null;
          reactions: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          match_id: string;
          match_source?: string;
          player_id?: string | null;
          reactions?: NonNullable<Json>;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          match_id?: string;
          match_source?: string;
          player_id?: string | null;
          reactions?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "match_comments_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          content: string;
          conversation_id: string;
          created_at: string | null;
          id: string;
          read_at: string | null;
          sender_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          conversation_id: string;
          created_at?: string | null;
          id?: string;
          read_at?: string | null;
          sender_id?: string | null;
        };
        Update: {
          content?: string;
          conversation_id?: string;
          created_at?: string | null;
          id?: string;
          read_at?: string | null;
          sender_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          content_preview: string;
          created_at: string;
          id: string;
          is_read: boolean;
          recipient_id: string;
          reference_id: string;
          sender_id: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          content_preview?: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          recipient_id: string;
          reference_id: string;
          sender_id: string;
          type: string;
        };
        Update: {
          content_preview?: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          recipient_id?: string;
          reference_id?: string;
          sender_id?: string;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      pandascore_sync_jobs: {
        Row: {
          completed_at: string | null;
          created_at: string;
          cursor: NonNullable<Json>;
          entity: string | null;
          error_details: NonNullable<Json>;
          error_message: string | null;
          game: string | null;
          id: string;
          kind: string;
          last_chunk_at: string | null;
          started_at: string | null;
          status: string;
          total_errors: number;
          total_synced: number;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          cursor?: NonNullable<Json>;
          entity?: string | null;
          error_details?: NonNullable<Json>;
          error_message?: string | null;
          game?: string | null;
          id?: string;
          kind?: string;
          last_chunk_at?: string | null;
          started_at?: string | null;
          status?: string;
          total_errors?: number;
          total_synced?: number;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          cursor?: NonNullable<Json>;
          entity?: string | null;
          error_details?: NonNullable<Json>;
          error_message?: string | null;
          game?: string | null;
          id?: string;
          kind?: string;
          last_chunk_at?: string | null;
          started_at?: string | null;
          status?: string;
          total_errors?: number;
          total_synced?: number;
        };
        Relationships: [];
      };
      pandascore_sync_logs: {
        Row: {
          completed_at: string | null;
          duration_ms: number | null;
          error_details: NonNullable<Json>;
          error_message: string | null;
          id: string;
          matches_errors: number | null;
          matches_synced: number | null;
          players_errors: number | null;
          players_synced: number | null;
          started_at: string;
          status: string;
          teams_errors: number | null;
          teams_synced: number | null;
          tournaments_errors: number | null;
          tournaments_synced: number | null;
          trigger: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          duration_ms?: number | null;
          error_details?: NonNullable<Json>;
          error_message?: string | null;
          id?: string;
          matches_errors?: number | null;
          matches_synced?: number | null;
          players_errors?: number | null;
          players_synced?: number | null;
          started_at?: string;
          status?: string;
          teams_errors?: number | null;
          teams_synced?: number | null;
          tournaments_errors?: number | null;
          tournaments_synced?: number | null;
          trigger?: string;
        };
        Update: {
          completed_at?: string | null;
          duration_ms?: number | null;
          error_details?: NonNullable<Json>;
          error_message?: string | null;
          id?: string;
          matches_errors?: number | null;
          matches_synced?: number | null;
          players_errors?: number | null;
          players_synced?: number | null;
          started_at?: string;
          status?: string;
          teams_errors?: number | null;
          teams_synced?: number | null;
          tournaments_errors?: number | null;
          tournaments_synced?: number | null;
          trigger?: string;
        };
        Relationships: [];
      };
      pandascore_sync_state: {
        Row: {
          id: number;
          incremental_running_since: string | null;
          last_incremental_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: number;
          incremental_running_since?: string | null;
          last_incremental_at?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: number;
          incremental_running_since?: string | null;
          last_incremental_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      platform_game_matches: {
        Row: {
          created_at: string;
          game_id: string | null;
          name: string | null;
          platform: string;
          source_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          game_id?: string | null;
          name?: string | null;
          platform: string;
          source_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          game_id?: string | null;
          name?: string | null;
          platform?: string;
          source_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_game_matches_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_translations: {
        Row: {
          abbreviation: string | null;
          id: string;
          language_code: string;
          name: string;
          platform_id: string;
        };
        ComputedFields: never;
        Insert: {
          abbreviation?: string | null;
          id?: string;
          language_code: string;
          name: string;
          platform_id: string;
        };
        Update: {
          abbreviation?: string | null;
          id?: string;
          language_code?: string;
          name?: string;
          platform_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_translations_platform_id_fkey";
            columns: ["platform_id"];
            isOneToOne: false;
            referencedRelation: "platforms";
            referencedColumns: ["id"];
          },
        ];
      };
      platforms: {
        Row: {
          created_at: string;
          icon_url: string | null;
          id: string;
          igdb_id: number | null;
          slug: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          icon_url?: string | null;
          id?: string;
          igdb_id?: number | null;
          slug: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          icon_url?: string | null;
          id?: string;
          igdb_id?: number | null;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      player_achievement_revocations: {
        Row: {
          achievement_key: string;
          revoked_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          achievement_key: string;
          revoked_at?: string;
          user_id: string;
        };
        Update: {
          achievement_key?: string;
          revoked_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      player_achievements: {
        Row: {
          achievement_key: string;
          id: string;
          unlocked_at: string;
          user_id: string;
          xp_awarded: number | null;
        };
        ComputedFields: never;
        Insert: {
          achievement_key: string;
          id?: string;
          unlocked_at?: string;
          user_id: string;
          xp_awarded?: number | null;
        };
        Update: {
          achievement_key?: string;
          id?: string;
          unlocked_at?: string;
          user_id?: string;
          xp_awarded?: number | null;
        };
        Relationships: [];
      };
      player_goals: {
        Row: {
          created_at: string;
          current_value: number;
          deadline: string | null;
          goal_type: string;
          id: string;
          target_value: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          current_value?: number;
          deadline?: string | null;
          goal_type: string;
          id?: string;
          target_value: number;
          user_id: string;
        };
        Update: {
          created_at?: string;
          current_value?: number;
          deadline?: string | null;
          goal_type?: string;
          id?: string;
          target_value?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      player_library_sync_jobs: {
        Row: {
          completed_at: string | null;
          created_at: string;
          current_item: string | null;
          error_message: string | null;
          id: string;
          imported: number;
          matched: number;
          phase: string;
          platform: string;
          private_profile: boolean;
          processed: number;
          started_at: string | null;
          status: string;
          total: number;
          unmatched: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          current_item?: string | null;
          error_message?: string | null;
          id?: string;
          imported?: number;
          matched?: number;
          phase?: string;
          platform: string;
          private_profile?: boolean;
          processed?: number;
          started_at?: string | null;
          status?: string;
          total?: number;
          unmatched?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          current_item?: string | null;
          error_message?: string | null;
          id?: string;
          imported?: number;
          matched?: number;
          phase?: string;
          platform?: string;
          private_profile?: boolean;
          processed?: number;
          started_at?: string | null;
          status?: string;
          total?: number;
          unmatched?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      player_linked_platforms: {
        Row: {
          access_token: string | null;
          auth_type: string;
          created_at: string | null;
          external_id: string | null;
          id: string;
          is_public: boolean;
          last_library_sync_at: string | null;
          platform: string;
          platform_avatar_url: string | null;
          platform_metadata: Json | null;
          platform_region: string | null;
          platform_username: string | null;
          player_id: string;
          refresh_token: string | null;
          token_expires_at: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          access_token?: string | null;
          auth_type?: string;
          created_at?: string | null;
          external_id?: string | null;
          id?: string;
          is_public?: boolean;
          last_library_sync_at?: string | null;
          platform: string;
          platform_avatar_url?: string | null;
          platform_metadata?: Json | null;
          platform_region?: string | null;
          platform_username?: string | null;
          player_id: string;
          refresh_token?: string | null;
          token_expires_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          access_token?: string | null;
          auth_type?: string;
          created_at?: string | null;
          external_id?: string | null;
          id?: string;
          is_public?: boolean;
          last_library_sync_at?: string | null;
          platform?: string;
          platform_avatar_url?: string | null;
          platform_metadata?: Json | null;
          platform_region?: string | null;
          platform_username?: string | null;
          player_id?: string;
          refresh_token?: string | null;
          token_expires_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "player_linked_platforms_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      player_perspectives: {
        Row: {
          created_at: string;
          id: string;
          igdb_id: number;
          name: string | null;
          slug: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          igdb_id: number;
          name?: string | null;
          slug?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          igdb_id?: number;
          name?: string | null;
          slug?: string | null;
        };
        Relationships: [];
      };
      player_posts: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          image_url: string | null;
          player_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          image_url?: string | null;
          player_id?: string | null;
          updated_at?: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          image_url?: string | null;
          player_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_posts_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      player_subscriptions: {
        Row: {
          created_at: string;
          id: string;
          subscriber_id: string;
          target_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          subscriber_id: string;
          target_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          subscriber_id?: string;
          target_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_subscriptions_subscriber_id_fkey";
            columns: ["subscriber_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "player_subscriptions_target_id_fkey";
            columns: ["target_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      player_wallets: {
        Row: {
          balance: number;
          created_at: string;
          player_id: string;
          total_earned: number;
          total_spent: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          balance?: number;
          created_at?: string;
          player_id: string;
          total_earned?: number;
          total_spent?: number;
          updated_at?: string;
        };
        Update: {
          balance?: number;
          created_at?: string;
          player_id?: string;
          total_earned?: number;
          total_spent?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_wallets_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      player_xp: {
        Row: {
          id: string;
          updated_at: string;
          user_id: string;
          xp_total: number;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          updated_at?: string;
          user_id: string;
          xp_total?: number;
        };
        Update: {
          id?: string;
          updated_at?: string;
          user_id?: string;
          xp_total?: number;
        };
        Relationships: [];
      };
      post_comments: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          player_id: string | null;
          post_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          player_id?: string | null;
          post_id: string;
          updated_at?: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          player_id?: string | null;
          post_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_comments_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_comments_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "player_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      post_mentions: {
        Row: {
          id: string;
          mentioned_player_id: string;
          post_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          mentioned_player_id: string;
          post_id: string;
        };
        Update: {
          id?: string;
          mentioned_player_id?: string;
          post_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_mentions_mentioned_player_id_fkey";
            columns: ["mentioned_player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_mentions_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "player_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      post_tags: {
        Row: {
          id: string;
          post_id: string;
          tag: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          post_id: string;
          tag: string;
        };
        Update: {
          id?: string;
          post_id?: string;
          tag?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_tags_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "player_posts";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          banner_url: string | null;
          created_at: string | null;
          deletion_requested_at: string | null;
          deletion_scheduled_for: string | null;
          id: string;
          is_suspended: boolean;
          level: number | null;
          preferred_locale: string | null;
          social_links: Json | null;
          stats_private: boolean | null;
          suspended_at: string | null;
          suspended_reason: string | null;
          suspended_until: string | null;
          updated_at: string | null;
          username: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          banner_url?: string | null;
          created_at?: string | null;
          deletion_requested_at?: string | null;
          deletion_scheduled_for?: string | null;
          id: string;
          is_suspended?: boolean;
          level?: number | null;
          preferred_locale?: string | null;
          social_links?: Json | null;
          stats_private?: boolean | null;
          suspended_at?: string | null;
          suspended_reason?: string | null;
          suspended_until?: string | null;
          updated_at?: string | null;
          username?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          banner_url?: string | null;
          created_at?: string | null;
          deletion_requested_at?: string | null;
          deletion_scheduled_for?: string | null;
          id?: string;
          is_suspended?: boolean;
          level?: number | null;
          preferred_locale?: string | null;
          social_links?: Json | null;
          stats_private?: boolean | null;
          suspended_at?: string | null;
          suspended_reason?: string | null;
          suspended_until?: string | null;
          updated_at?: string | null;
          username?: string | null;
        };
        Relationships: [];
      };
      rate_limit_events: {
        Row: {
          created_at: string;
          id: number;
          key: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          key: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          key?: string;
        };
        Relationships: [];
      };
      rating_systems: {
        Row: {
          code: string;
          country_codes: string[] | null;
          created_at: string | null;
          description: string | null;
          id: string;
          name: string;
          website_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          country_codes?: string[] | null;
          created_at?: string | null;
          description?: string | null;
          id?: string;
          name: string;
          website_url?: string | null;
        };
        Update: {
          code?: string;
          country_codes?: string[] | null;
          created_at?: string | null;
          description?: string | null;
          id?: string;
          name?: string;
          website_url?: string | null;
        };
        Relationships: [];
      };
      rating_translations: {
        Row: {
          description: string;
          id: string;
          language_code: string;
          rating_id: string;
        };
        ComputedFields: never;
        Insert: {
          description: string;
          id?: string;
          language_code: string;
          rating_id: string;
        };
        Update: {
          description?: string;
          id?: string;
          language_code?: string;
          rating_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rating_translations_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "rating_translations_rating_id_fkey";
            columns: ["rating_id"];
            isOneToOne: false;
            referencedRelation: "ratings";
            referencedColumns: ["id"];
          },
        ];
      };
      ratings: {
        Row: {
          code: string;
          color_hex: string | null;
          created_at: string | null;
          description: string | null;
          display_name: string;
          icon_url: string | null;
          id: string;
          minimum_age: number | null;
          rating_system_id: string | null;
          sort_order: number | null;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          color_hex?: string | null;
          created_at?: string | null;
          description?: string | null;
          display_name: string;
          icon_url?: string | null;
          id?: string;
          minimum_age?: number | null;
          rating_system_id?: string | null;
          sort_order?: number | null;
        };
        Update: {
          code?: string;
          color_hex?: string | null;
          created_at?: string | null;
          description?: string | null;
          display_name?: string;
          icon_url?: string | null;
          id?: string;
          minimum_age?: number | null;
          rating_system_id?: string | null;
          sort_order?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "ratings_rating_system_id_fkey";
            columns: ["rating_system_id"];
            isOneToOne: false;
            referencedRelation: "rating_systems";
            referencedColumns: ["id"];
          },
        ];
      };
      recommendation_dismissals: {
        Row: {
          created_at: string;
          game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          game_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recommendation_dismissals_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      review_votes: {
        Row: {
          created_at: string;
          id: string;
          review_id: string;
          user_id: string | null;
          vote_type: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          review_id: string;
          user_id?: string | null;
          vote_type: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          review_id?: string;
          user_id?: string | null;
          vote_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "review_votes_review_id_fkey";
            columns: ["review_id"];
            isOneToOne: false;
            referencedRelation: "game_reviews";
            referencedColumns: ["id"];
          },
        ];
      };
      series: {
        Row: {
          created_at: string;
          id: string;
          igdb_id: number;
          name: string | null;
          slug: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          igdb_id: number;
          name?: string | null;
          slug?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          igdb_id?: number;
          name?: string | null;
          slug?: string | null;
        };
        Relationships: [];
      };
      species: {
        Row: {
          created_at: string | null;
          id: string;
          igdb_id: number | null;
          slug: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          igdb_id?: number | null;
          slug: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          igdb_id?: number | null;
          slug?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      species_translations: {
        Row: {
          id: string;
          language_code: string;
          name: string;
          species_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          language_code: string;
          name: string;
          species_id: string;
        };
        Update: {
          id?: string;
          language_code?: string;
          name?: string;
          species_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "species_translations_language_code_fkey";
            columns: ["language_code"];
            isOneToOne: false;
            referencedRelation: "languages";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "species_translations_species_id_fkey";
            columns: ["species_id"];
            isOneToOne: false;
            referencedRelation: "species";
            referencedColumns: ["id"];
          },
        ];
      };
      stores: {
        Row: {
          created_at: string | null;
          id: string;
          is_active: boolean | null;
          logo_url: string | null;
          name: string;
          updated_at: string | null;
          website_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          is_active?: boolean | null;
          logo_url?: string | null;
          name: string;
          updated_at?: string | null;
          website_url?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          is_active?: boolean | null;
          logo_url?: string | null;
          name?: string;
          updated_at?: string | null;
          website_url?: string | null;
        };
        Relationships: [];
      };
      stripe_webhook_events: {
        Row: {
          id: string;
          received_at: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          received_at?: string;
          type: string;
        };
        Update: {
          id?: string;
          received_at?: string;
          type?: string;
        };
        Relationships: [];
      };
      supported_languages: {
        Row: {
          code: string;
          name: string;
          native_name: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          name: string;
          native_name: string;
        };
        Update: {
          code?: string;
          name?: string;
          native_name?: string;
        };
        Relationships: [];
      };
      themes: {
        Row: {
          created_at: string;
          id: string;
          igdb_id: number;
          name: string | null;
          slug: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          igdb_id: number;
          name?: string | null;
          slug?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          igdb_id?: number;
          name?: string | null;
          slug?: string | null;
        };
        Relationships: [];
      };
      translation_stats_cache: {
        Row: {
          complete: number;
          entity_type: string;
          language_code: string;
          missing: number;
          partial: number;
          percentage: number;
          total: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          complete?: number;
          entity_type: string;
          language_code: string;
          missing?: number;
          partial?: number;
          percentage?: number;
          total?: number;
          updated_at?: string;
        };
        Update: {
          complete?: number;
          entity_type?: string;
          language_code?: string;
          missing?: number;
          partial?: number;
          percentage?: number;
          total?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_library: {
        Row: {
          added_at: string | null;
          backlog_position: number | null;
          external_playtime_seconds: number | null;
          game_id: string;
          id: string;
          notes: string | null;
          play_time_completely: number | null;
          play_time_hastily: number | null;
          play_time_hours: number | null;
          play_time_normally: number | null;
          priority: number;
          rating: number | null;
          source_id: string | null;
          source_platform: string | null;
          status: string | null;
          synced_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_at?: string | null;
          backlog_position?: number | null;
          external_playtime_seconds?: number | null;
          game_id: string;
          id?: string;
          notes?: string | null;
          play_time_completely?: number | null;
          play_time_hastily?: number | null;
          play_time_hours?: number | null;
          play_time_normally?: number | null;
          priority?: number;
          rating?: number | null;
          source_id?: string | null;
          source_platform?: string | null;
          status?: string | null;
          synced_at?: string | null;
          user_id: string;
        };
        Update: {
          added_at?: string | null;
          backlog_position?: number | null;
          external_playtime_seconds?: number | null;
          game_id?: string;
          id?: string;
          notes?: string | null;
          play_time_completely?: number | null;
          play_time_hastily?: number | null;
          play_time_hours?: number | null;
          play_time_normally?: number | null;
          priority?: number;
          rating?: number | null;
          source_id?: string | null;
          source_platform?: string | null;
          status?: string | null;
          synced_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_library_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      user_platform_titles: {
        Row: {
          name: string | null;
          platform: string;
          source_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          name?: string | null;
          platform: string;
          source_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          name?: string | null;
          platform?: string;
          source_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      esport_prediction_leaderboard: {
        Row: {
          accuracy_rate: number | null;
          correct_predictions: number | null;
          player_id: string;
          total_predictions: number | null;
          total_profit: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "esport_predictions_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      add_player_xp: {
        Args: { p_delta: number; p_user_id: string };
        Returns: { new_xp: number; previous_xp: number }[];
      };
      apply_igdb_popularity: { Args: { p_rows: Json }; Returns: number };
      are_friends: { Args: { p_player_a: string; p_player_b: string }; Returns: boolean };
      assert_games_column: { Args: { p_column: string }; Returns: undefined };
      award_activity_reward: {
        Args: { p_activity_type: string; p_player_id: string; p_reference_id: string };
        Returns: Json;
      };
      cleanup_old_igdb_webhook_events: { Args: Record<PropertyKey, never>; Returns: undefined };
      cleanup_orphaned_data: { Args: Record<PropertyKey, never>; Returns: undefined };
      cleanup_orphaned_prices: { Args: Record<PropertyKey, never>; Returns: undefined };
      cleanup_orphaned_rating_data: { Args: Record<PropertyKey, never>; Returns: undefined };
      company_game_counts: {
        Args: { p_company_ids: string[] };
        Returns: { company_id: string; game_count: number }[];
      };
      compare_game_prices: {
        Args: { game_uuid: string };
        Returns: {
          average_price: number;
          best_price: number;
          currency: string;
          game_id: string;
          price_range: number;
          stores_with_prices: Json;
          total_stores: number;
          worst_price: number;
        }[];
      };
      compute_hybrid_popularity: {
        Args: {
          p_igdb_playing: number;
          p_igdb_visits: number;
          p_igdb_want: number;
          p_last_activity_at: string;
          p_popularity_score: number;
          p_view_count: number;
        };
        Returns: number;
      };
      compute_trending_score: {
        Args: {
          p_hybrid: number;
          p_igdb_want: number;
          p_is_adult: boolean;
          p_release_date: string;
        };
        Returns: number;
      };
      consume_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number };
        Returns: Json;
      };
      count_characters_missing_image: { Args: Record<PropertyKey, never>; Returns: number };
      count_games_missing_fields: { Args: { p_fields: Json }; Returns: Json };
      count_recent_game_imports: {
        Args: { target_user_id: string; window_seconds: number };
        Returns: number;
      };
      create_store: {
        Args: { logo_url?: string; store_name: string; website_url?: string };
        Returns: {
          message: string;
          store_id: string;
          success: boolean;
        }[];
      };
      ensure_player_wallet: { Args: { p_player_id: string }; Returns: undefined };
      fast_count_estimate: { Args: { table_name: string }; Returns: number };
      get_active_stores: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          id: string;
          is_active: boolean;
          logo_url: string;
          name: string;
          updated_at: string;
          website_url: string;
        }[];
      };
      get_admin_games_listing: {
        Args: {
          p_limit?: number;
          p_locale?: string;
          p_offset?: number;
          p_search?: string;
          p_sort_by?: string;
          p_sort_order?: string;
        };
        Returns: Json;
      };
      get_best_price: {
        Args: { game_uuid: string };
        Returns: {
          created_at: string;
          currency: string;
          game_id: string;
          id: string;
          is_available: boolean;
          last_updated: string;
          platform: string;
          price: number;
          store_id: string;
          store_logo_url: string;
          store_name: string;
          store_url: string;
          store_website_url: string;
        }[];
      };
      get_character_favorite_count: { Args: { character_uuid: string }; Returns: number };
      get_common_games: {
        Args: {
          current_user_id: string;
          game_locale?: string;
          page_number?: number;
          page_size?: number;
          target_player_id: string;
        };
        Returns: {
          cover_image_url: string;
          game_id: string;
          genre_names: string[];
          slug: string;
          title: string;
          total_count: number;
        }[];
      };
      get_friends_feed: {
        Args: {
          event_type?: string;
          locale_code?: string;
          page_number?: number;
          page_size?: number;
          viewer_uuid: string;
        };
        Returns: Json;
      };
      get_friends_feed_unchecked: {
        Args: {
          event_type?: string;
          locale_code?: string;
          page_number?: number;
          page_size?: number;
          viewer_uuid: string;
        };
        Returns: Json;
      };
      get_game_companies: {
        Args: { company_role?: string; game_uuid: string };
        Returns: {
          company_id: string;
          company_name: string;
          company_slug: string;
          is_primary: boolean;
          role: string;
        }[];
      };
      get_game_filter_counts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          facet: string;
          game_count: number;
          ref_id: string;
        }[];
      };
      get_game_prices: {
        Args: { game_uuid: string; platform_filter?: string; store_filter?: string };
        Returns: {
          created_at: string;
          currency: string;
          game_id: string;
          id: string;
          is_available: boolean;
          last_updated: string;
          platform: string;
          price: number;
          store_id: string;
          store_logo_url: string;
          store_name: string;
          store_url: string;
          store_website_url: string;
        }[];
      };
      get_games_listing: {
        Args: {
          p_esport?: boolean;
          p_game_ids?: string[];
          p_in_library?: boolean;
          p_include_description?: boolean;
          p_limit?: number;
          p_locale?: string;
          p_offset?: number;
          p_sort_by?: string;
          p_user_id?: string;
        };
        Returns: Json;
      };
      get_player_activity: {
        Args: {
          event_type?: string;
          locale_code?: string;
          page_number?: number;
          page_size?: number;
          player_uuid: string;
        };
        Returns: Json;
      };
      get_player_activity_unchecked: {
        Args: {
          event_type?: string;
          locale_code?: string;
          page_number?: number;
          page_size?: number;
          player_uuid: string;
        };
        Returns: Json;
      };
      get_price_history: {
        Args: {
          end_date?: string;
          game_uuid: string;
          platform_filter?: string;
          start_date?: string;
          store_filter?: string;
        };
        Returns: {
          currency: string;
          game_id: string;
          id: string;
          platform: string;
          price: number;
          recorded_at: string;
          store_id: string;
          store_logo_url: string;
          store_name: string;
        }[];
      };
      get_price_history_stats: {
        Args: { game_uuid: string };
        Returns: {
          avg_price: number;
          currency: string;
          max_price: number;
          min_price: number;
          total_snapshots: number;
        }[];
      };
      get_primary_game_rating: {
        Args: { game_uuid: string; lang_code?: string };
        Returns: {
          color_hex: string;
          content_descriptors: Json;
          minimum_age: number;
          rating_display_name: string;
          rating_system_code: string;
        }[];
      };
      get_store_stats: {
        Args: { store_uuid: string };
        Returns: {
          average_price: number;
          highest_price: number;
          last_price_update: string;
          lowest_price: number;
          store_id: string;
          store_name: string;
          total_games: number;
        }[];
      };
      get_subscribed_feed: {
        Args: {
          locale_code?: string;
          page_number?: number;
          page_size?: number;
          viewer_uuid: string;
        };
        Returns: Json;
      };
      get_subscribed_feed_unchecked: {
        Args: {
          locale_code?: string;
          page_number?: number;
          page_size?: number;
          viewer_uuid: string;
        };
        Returns: Json;
      };
      get_translation_entities: {
        Args: {
          p_entity_type: string;
          p_languages: string[];
          p_limit?: number;
          p_page?: number;
          p_required_fields: string[];
          p_search?: string;
          p_status?: string;
        };
        Returns: {
          entity_id: string;
          identifier: string;
          total_count: number;
        }[];
      };
      get_trending_post_tags: {
        Args: { tag_limit?: number };
        Returns: {
          post_count: number;
          tag: string;
        }[];
      };
      get_user_games_count: { Args: { user_uuid: string }; Returns: number };
      get_user_library_stats: {
        Args: { user_uuid: string };
        Returns: {
          average_rating: number;
          completed_games: number;
          owned_games: number;
          total_games: number;
          total_play_time: number;
        }[];
      };
      has_pending_group_invitation: { Args: { p_group_id: string }; Returns: boolean };
      increment_character_view_count: { Args: { p_character_id: string }; Returns: undefined };
      increment_game_view_count: { Args: { p_game_id: string }; Returns: undefined };
      increment_pandascore_job_progress: {
        Args: {
          p_cursor: Json;
          p_error_details: Json;
          p_errors_delta: number;
          p_job_id: string;
          p_synced_delta: number;
        };
        Returns: undefined;
      };
      invoke_edge_function: { Args: { p_body: Json; p_function: string }; Returns: number };
      is_admin: { Args: { user_id?: string }; Returns: boolean };
      is_character_favorited: {
        Args: { character_uuid: string; user_uuid: string };
        Returns: boolean;
      };
      is_community_member: {
        Args: { p_community_id: string; p_player_id: string };
        Returns: boolean;
      };
      is_community_owner_or_moderator: {
        Args: { p_community_id: string; p_player_id: string };
        Returns: boolean;
      };
      is_community_public: { Args: { p_community_id: string }; Returns: boolean };
      is_game_in_user_library: { Args: { game_uuid: string; user_uuid: string }; Returns: boolean };
      is_group_member: { Args: { p_group_id: string; p_player_id: string }; Returns: boolean };
      is_group_owner_or_moderator: {
        Args: { p_group_id: string; p_player_id: string };
        Returns: boolean;
      };
      is_group_public: { Args: { p_group_id: string }; Returns: boolean };
      is_stats_private: { Args: { p_user_id: string }; Returns: boolean };
      is_user_suspended: { Args: { uid: string }; Returns: boolean };
      is_valid_cancellation_policy: { Args: { p_policy: Json }; Returns: boolean };
      library_engagement_weight: {
        Args: { p_added_at: string; p_play_time_hours: number; p_rating: number; p_status: string };
        Returns: number;
      };
      list_admin_comments: {
        Args: {
          p_ascending: boolean;
          p_limit: number;
          p_offset: number;
          p_sort_by: string;
          p_term: string;
        };
        Returns: {
          character_id: string;
          character_name: string;
          content: string;
          created_at: string;
          id: string;
          total: number;
          updated_at: string;
          user_id: string;
          username: string;
        }[];
      };
      list_admin_reviews: {
        Args: {
          p_ascending: boolean;
          p_limit: number;
          p_offset: number;
          p_sort_by: string;
          p_term: string;
        };
        Returns: {
          content: string;
          created_at: string;
          game_id: string;
          game_title: string;
          id: string;
          rating: number;
          total: number;
          updated_at: string;
          user_id: string;
          username: string;
        }[];
      };
      list_characters_missing_image: {
        Args: { p_limit: number; p_offset: number };
        Returns: {
          id: string;
          igdb_id: number;
          slug: string;
          total: number;
          view_count: number;
        }[];
      };
      list_characters_missing_image_after: {
        Args: { p_after: string | null; p_limit: number };
        Returns: {
          id: string;
          igdb_id: number;
        }[];
      };
      list_franchises: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string };
        Returns: {
          cover_image_url: string;
          game_count: number;
          id: string;
          kind: string;
          name: string;
          slug: string;
          total_count: number;
        }[];
      };
      list_games_missing_field: {
        Args: { p_column: string; p_limit: number; p_offset: number; p_override: string };
        Returns: {
          cover_image_url: string;
          id: string;
          igdb_id: number;
          metascore: number;
          slug: string;
          total: number;
          view_count: number;
        }[];
      };
      list_games_missing_field_after: {
        Args: { p_after: string | null; p_column: string; p_limit: number; p_override: string };
        Returns: {
          id: string;
          igdb_id: number;
        }[];
      };
      open_coin_wallet: { Args: { p_player_id: string }; Returns: undefined };
      pandascore_acquire_lock: {
        Args: { stale_after?: string };
        Returns: {
          acquired: boolean;
          held_since: string;
          since: string;
        }[];
      };
      pandascore_release_lock: { Args: { advance_cursor_to?: string }; Returns: undefined };
      place_esport_prediction: {
        Args: {
          p_amount: number;
          p_game: string;
          p_match_id: number;
          p_match_name: string;
          p_player_id: string;
          p_predicted_winner_id: number;
          p_predicted_winner_name: string;
        };
        Returns: {
          amount: number;
          created_at: string;
          game: string;
          id: string;
          match_id: number;
          match_name: string;
          payout: number | null;
          player_id: string;
          predicted_winner_id: number;
          predicted_winner_name: string;
          resolved_at: string | null;
          status: string;
        };
        SetofOptions: {
          from: "*";
          to: "esport_predictions";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      post_coin_entry: {
        Args: {
          p_activity_type?: string;
          p_amount: number;
          p_description?: string;
          p_ledger_key?: string;
          p_player_id: string;
          p_reference_id?: string;
          p_type: string;
        };
        Returns: Json;
      };
      purge_account_data: { Args: { p_user_id: string }; Returns: Json };
      recommend_games: {
        Args: {
          p_exclude_ids?: string[];
          p_limit?: number;
          p_source_ids: string[];
          p_source_weights: number[];
        };
        Returns: {
          collaborative_score: number;
          content_score: number;
          game_id: string;
          quality_score: number;
          score: number;
          similar_score: number;
        }[];
      };
      recommend_games_for_me: {
        Args: { p_limit?: number };
        Returns: {
          collaborative_score: number;
          content_score: number;
          game_id: string;
          quality_score: number;
          score: number;
          similar_score: number;
        }[];
      };
      recommend_similar_games: {
        Args: { p_game_id: string; p_limit?: number };
        Returns: {
          collaborative_score: number;
          content_score: number;
          game_id: string;
          quality_score: number;
          score: number;
          similar_score: number;
        }[];
      };
      record_igdb_webhook_event: {
        Args: { p_entity_type: string; p_event_type: string; p_igdb_id: number; p_payload: Json };
        Returns: {
          duplicate: boolean;
          event_id: string;
        }[];
      };
      refresh_translation_stats: { Args: Record<PropertyKey, never>; Returns: undefined };
      refresh_translation_stats_cross_lang: {
        Args: {
          p_entity_type: string;
          p_fk_column: string;
          p_languages?: string[];
          p_required_fields: string[];
          p_translation_table: string;
        };
        Returns: undefined;
      };
      refresh_translation_stats_for_type: {
        Args: {
          p_entity_type: string;
          p_fk_column: string;
          p_required_fields: string[];
          p_translation_table: string;
        };
        Returns: undefined;
      };
      refresh_trending_scores: { Args: Record<PropertyKey, never>; Returns: number };
      release_job_lock: { Args: { p_name: string; p_token: string }; Returns: undefined };
      reorder_backlog: {
        Args: { ordered_game_ids: string[]; user_uuid: string };
        Returns: undefined;
      };
      search_stores: {
        Args: { search_term: string };
        Returns: {
          created_at: string;
          id: string;
          is_active: boolean;
          logo_url: string;
          name: string;
          updated_at: string;
          website_url: string;
        }[];
      };
      set_game_named_links: {
        Args: {
          p_entries: Json;
          p_game_id: string;
          p_link_column: string;
          p_link_table: string;
          p_ref_table: string;
        };
        Returns: undefined;
      };
      set_games_metadata: { Args: { p_items: Json }; Returns: number };
      settle_esport_match: { Args: { p_match_id: number; p_winner_id: number }; Returns: number };
      toggle_match_comment_reaction: {
        Args: { p_comment_id: string; p_emoji: string };
        Returns: {
          content: string;
          created_at: string;
          id: string;
          match_id: string;
          match_source: string;
          player_id: string | null;
          reactions: NonNullable<Json>;
        };
        SetofOptions: {
          from: "*";
          to: "match_comments";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      try_acquire_job_lock: { Args: { p_name: string; p_ttl_seconds: number }; Returns: string };
      update_store: {
        Args: {
          is_active_param?: boolean;
          logo_url_param?: string;
          store_id: string;
          store_name?: string;
          website_url_param?: string;
        };
        Returns: {
          message: string;
          success: boolean;
        }[];
      };
      validate_price_data: {
        Args: Record<PropertyKey, never>;
        Returns: {
          issue_count: number;
          issue_type: string;
          sample_ids: string[];
          table_name: string;
        }[];
      };
      validate_store_data: {
        Args: { logo_url?: string; store_name: string; website_url?: string };
        Returns: {
          error_message: string;
          is_valid: boolean;
        }[];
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
