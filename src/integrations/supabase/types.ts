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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      active_sessions: {
        Row: {
          elapsed_seconds: number
          is_running: boolean
          last_seen_at: string
          mission: string
          started_at: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          elapsed_seconds?: number
          is_running?: boolean
          last_seen_at?: string
          mission?: string
          started_at?: string
          subject: string
          user_id: string
        }
        Update: {
          elapsed_seconds?: number
          is_running?: boolean
          last_seen_at?: string
          mission?: string
          started_at?: string
          subject?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_notebooks: {
        Row: {
          cover_emoji: string | null
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          published: boolean
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_emoji?: string | null
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          published?: boolean
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          cover_emoji?: string | null
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          published?: boolean
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_notes: {
        Row: {
          background_image_url: string | null
          blocks: NonNullable<Json>
          cover_emoji: string | null
          created_at: string
          created_by: string | null
          id: string
          notebook_id: string | null
          published: boolean
          template: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          background_image_url?: string | null
          blocks?: NonNullable<Json>
          cover_emoji?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notebook_id?: string | null
          published?: boolean
          template?: string
          title: string
          updated_at?: string
        }
        Update: {
          background_image_url?: string | null
          blocks?: NonNullable<Json>
          cover_emoji?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notebook_id?: string | null
          published?: boolean
          template?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_notes_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "admin_notebooks"
            referencedColumns: ["id"]
          },
        ]
      }
      advice_comments: {
        Row: {
          author_name: string
          body: string
          created_at: string
          id: string
          topic_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_name: string
          body: string
          created_at?: string
          id?: string
          topic_id: string
          user_id: string
        }
        Update: {
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          topic_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "advice_comments_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "advice_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      advice_topics: {
        Row: {
          author_name: string
          body: string
          created_at: string
          id: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_name: string
          body?: string
          created_at?: string
          id?: string
          title: string
          user_id: string
        }
        Update: {
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      ahmed_flashcard_overrides: {
        Row: {
          answer: string | null
          card_id: string
          chapter: number
          deleted: boolean
          language: string
          question: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          card_id: string
          chapter: number
          deleted?: boolean
          language: string
          question?: string | null
          updated_at?: string
        }
        Update: {
          answer?: string | null
          card_id?: string
          chapter?: number
          deleted?: boolean
          language?: string
          question?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ahmed_nadawi_ch3_attempt_archive: {
        Row: {
          admin_test: boolean
          archived_at: string
          attempt_id: string
          record: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_test: boolean
          archived_at?: string
          attempt_id: string
          record: NonNullable<Json>
          user_id: string
        }
        Update: {
          admin_test?: boolean
          archived_at?: string
          attempt_id?: string
          record?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      ahmed_nadawi_contest_attempts: {
        Row: {
          answers: NonNullable<Json>
          completed_at: string | null
          curriculum: string
          elapsed_ms: number | null
          id: string
          items: NonNullable<Json>
          question_index: number
          question_started_at: string
          score: number
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          curriculum: string
          elapsed_ms?: number | null
          id?: string
          items: NonNullable<Json>
          question_index?: number
          question_started_at: string
          score?: number
          started_at: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          curriculum?: string
          elapsed_ms?: number | null
          id?: string
          items?: NonNullable<Json>
          question_index?: number
          question_started_at?: string
          score?: number
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ahmed_nadawi_contest_questions: {
        Row: {
          id: string
          item: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id: string
          item: NonNullable<Json>
        }
        Update: {
          id?: string
          item?: NonNullable<Json>
        }
        Relationships: []
      }
      ahmed_nadawi_contest_test_attempts: {
        Row: {
          answers: NonNullable<Json>
          completed_at: string | null
          curriculum: string
          elapsed_ms: number | null
          id: string
          items: NonNullable<Json>
          question_index: number
          question_started_at: string
          score: number
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          curriculum: string
          elapsed_ms?: number | null
          id?: string
          items: NonNullable<Json>
          question_index?: number
          question_started_at: string
          score?: number
          started_at: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          curriculum?: string
          elapsed_ms?: number | null
          id?: string
          items?: NonNullable<Json>
          question_index?: number
          question_started_at?: string
          score?: number
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bank_problems: {
        Row: {
          chapter: number
          chapter_title: string | null
          created_at: string
          created_by: string | null
          difficulty: string
          final_answer: string | null
          formula: string | null
          given_data: string | null
          id: string
          language: string
          problem: string
          section: string | null
          solution: string
          sort_order: number
          source: string | null
          subject: string
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chapter: number
          chapter_title?: string | null
          created_at?: string
          created_by?: string | null
          difficulty?: string
          final_answer?: string | null
          formula?: string | null
          given_data?: string | null
          id?: string
          language?: string
          problem: string
          section?: string | null
          solution: string
          sort_order?: number
          source?: string | null
          subject: string
          tags?: string[]
          updated_at?: string
        }
        Update: {
          chapter?: number
          chapter_title?: string | null
          created_at?: string
          created_by?: string | null
          difficulty?: string
          final_answer?: string | null
          formula?: string | null
          given_data?: string | null
          id?: string
          language?: string
          problem?: string
          section?: string | null
          solution?: string
          sort_order?: number
          source?: string | null
          subject?: string
          tags?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      bank_text_questions: {
        Row: {
          answer: string
          chapter: number
          chapter_title: string | null
          created_at: string
          created_by: string | null
          difficulty: string
          id: string
          language: string
          question: string
          section: string | null
          sort_order: number
          source: string | null
          subject: string
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          chapter: number
          chapter_title?: string | null
          created_at?: string
          created_by?: string | null
          difficulty?: string
          id?: string
          language?: string
          question: string
          section?: string | null
          sort_order?: number
          source?: string | null
          subject: string
          tags?: string[]
          updated_at?: string
        }
        Update: {
          answer?: string
          chapter?: number
          chapter_title?: string | null
          created_at?: string
          created_by?: string | null
          difficulty?: string
          id?: string
          language?: string
          question?: string
          section?: string | null
          sort_order?: number
          source?: string | null
          subject?: string
          tags?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      battle_channel_settings: {
        Row: {
          chat_id: string
          enabled: boolean
          id: boolean
          invite_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chat_id?: string
          enabled?: boolean
          id?: boolean
          invite_url?: string
          updated_at?: string
        }
        Update: {
          chat_id?: string
          enabled?: boolean
          id?: boolean
          invite_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      battle_invites: {
        Row: {
          chapter: number
          created_at: string
          from_name: string
          from_user_id: string
          id: string
          language: string
          question_count: number
          room_code: string
          status: string
          subject: string
          to_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chapter?: number
          created_at?: string
          from_name?: string
          from_user_id: string
          id?: string
          language?: string
          question_count?: number
          room_code: string
          status?: string
          subject?: string
          to_user_id: string
          updated_at?: string
        }
        Update: {
          chapter?: number
          created_at?: string
          from_name?: string
          from_user_id?: string
          id?: string
          language?: string
          question_count?: number
          room_code?: string
          status?: string
          subject?: string
          to_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      canvases: {
        Row: {
          client_id: string
          created_at: string
          data: NonNullable<Json>
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          name?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      challenge_attempts: {
        Row: {
          challenge_id: string
          correct_count: number
          created_at: string
          display_name: string
          id: string
          total_count: number
          total_ms: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge_id: string
          correct_count?: number
          created_at?: string
          display_name?: string
          id?: string
          total_count?: number
          total_ms?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          challenge_id?: string
          correct_count?: number
          created_at?: string
          display_name?: string
          id?: string
          total_count?: number
          total_ms?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_attempts_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_questions: {
        Row: {
          answer_index: number
          challenge_id: string
          choices: NonNullable<Json>
          created_at: string
          explanation: string | null
          id: string
          question: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer_index: number
          challenge_id: string
          choices: NonNullable<Json>
          created_at?: string
          explanation?: string | null
          id?: string
          question: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          answer_index?: number
          challenge_id?: string
          choices?: NonNullable<Json>
          created_at?: string
          explanation?: string | null
          id?: string
          question?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_questions_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          image_url: string | null
          language: string
          seconds_per_question: number
          starts_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          language?: string
          seconds_per_question?: number
          starts_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          language?: string
          seconds_per_question?: number
          starts_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      channel_battles: {
        Row: {
          chapter: number
          created_at: string
          expires_at: string
          guest_user_id: string | null
          host_name: string
          host_seen_at: string
          host_user_id: string
          id: string
          language: string
          question_count: number
          room_key: string
          status: string
          subject: string
          telegram_chat_id: string | null
          telegram_message_id: number | null
          telegram_state: string
          telegram_synced_status: string | null
          _channel_battle_payload: Json | null
        }
        ComputedFields: "_channel_battle_payload"
        Insert: {
          chapter: number
          created_at?: string
          expires_at?: string
          guest_user_id?: string | null
          host_name: string
          host_seen_at?: string
          host_user_id: string
          id: string
          language: string
          question_count: number
          room_key?: string
          status?: string
          subject: string
          telegram_chat_id?: string | null
          telegram_message_id?: number | null
          telegram_state?: string
          telegram_synced_status?: string | null
        }
        Update: {
          chapter?: number
          created_at?: string
          expires_at?: string
          guest_user_id?: string | null
          host_name?: string
          host_seen_at?: string
          host_user_id?: string
          id?: string
          language?: string
          question_count?: number
          room_key?: string
          status?: string
          subject?: string
          telegram_chat_id?: string | null
          telegram_message_id?: number | null
          telegram_state?: string
          telegram_synced_status?: string | null
        }
        Relationships: []
      }
      character_unlocks: {
        Row: {
          character_key: string
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          character_key: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          character_key?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      christmas_streak_gifts: {
        Row: {
          earned_on: string
          expires_at: string | null
          opened_at: string | null
          redraw_reward: string | null
          redraw_variant: number | null
          reward: string | null
          user_id: string
          variant: number | null
        }
        ComputedFields: never
        Insert: {
          earned_on: string
          expires_at?: string | null
          opened_at?: string | null
          redraw_reward?: string | null
          redraw_variant?: number | null
          reward?: string | null
          user_id: string
          variant?: number | null
        }
        Update: {
          earned_on?: string
          expires_at?: string | null
          opened_at?: string | null
          redraw_reward?: string | null
          redraw_variant?: number | null
          reward?: string | null
          user_id?: string
          variant?: number | null
        }
        Relationships: []
      }
      code_market_dm_deliveries: {
        Row: {
          campaign: string
          next_attempt_at: string
          reserved_at: string | null
          state: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          campaign: string
          next_attempt_at?: string
          reserved_at?: string | null
          state?: string
          telegram_id: number
        }
        Update: {
          campaign?: string
          next_attempt_at?: string
          reserved_at?: string | null
          state?: string
          telegram_id?: number
        }
        Relationships: []
      }
      code_market_dm_opt_out: {
        Row: {
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          telegram_id: number
        }
        Update: {
          telegram_id?: number
        }
        Relationships: []
      }
      community_code_listings: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          price_iqd: number | null
          sold_at: string | null
          telegram_username: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          price_iqd?: number | null
          sold_at?: string | null
          telegram_username: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          price_iqd?: number | null
          sold_at?: string | null
          telegram_username?: string
        }
        Relationships: []
      }
      community_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          post_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_friends: {
        Row: {
          created_at: string
          friend_id: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          friend_id: string
          owner_id: string
        }
        Update: {
          created_at?: string
          friend_id?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_friends_friend_id_fkey"
            columns: ["friend_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      community_post_reactions: {
        Row: {
          post_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          post_id: string
          reaction: string
          user_id: string
        }
        Update: {
          post_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          photo_paths: string[]
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          photo_paths?: string[]
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          photo_paths?: string[]
        }
        Relationships: []
      }
      course_chapters: {
        Row: {
          course_id: string
          created_at: string
          id: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_chapters_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_enrollments: {
        Row: {
          course_id: string
          enrolled_at: string
          enrolled_by: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          enrolled_at?: string
          enrolled_by?: string | null
          id?: string
          user_id: string
        }
        Update: {
          course_id?: string
          enrolled_at?: string
          enrolled_by?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_exam_answer_keys: {
        Row: {
          answer_path: string | null
          created_at: string
          exam_id: string
          key_text: string
          marks: NonNullable<Json>
          question_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer_path?: string | null
          created_at?: string
          exam_id: string
          key_text?: string
          marks?: NonNullable<Json>
          question_count: number
          updated_at?: string
        }
        Update: {
          answer_path?: string | null
          created_at?: string
          exam_id?: string
          key_text?: string
          marks?: NonNullable<Json>
          question_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_exam_answer_keys_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: true
            referencedRelation: "course_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      course_exam_completions: {
        Row: {
          completed_at: string
          course_id: string
          created_at: string
          exam_id: string
          graded_out_of: number | null
          id: string
          score: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          course_id: string
          created_at?: string
          exam_id: string
          graded_out_of?: number | null
          id?: string
          score?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string
          course_id?: string
          created_at?: string
          exam_id?: string
          graded_out_of?: number | null
          id?: string
          score?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_exam_completions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "course_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      course_exam_plans: {
        Row: {
          acknowledged_step: number
          created_at: string
          custom_exams: Json | null
          exam_mode: string
          free_curriculum: string | null
          full_name: string | null
          interval_days: number
          start_date: string
          subjects: string[]
          telegram_username: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_step?: number
          created_at?: string
          custom_exams?: Json | null
          exam_mode?: string
          free_curriculum?: string | null
          full_name?: string | null
          interval_days?: number
          start_date?: string
          subjects?: string[]
          telegram_username?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          acknowledged_step?: number
          created_at?: string
          custom_exams?: Json | null
          exam_mode?: string
          free_curriculum?: string | null
          full_name?: string | null
          interval_days?: number
          start_date?: string
          subjects?: string[]
          telegram_username?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      course_exams: {
        Row: {
          answer_path: string
          chapter: string
          course_id: string
          created_at: string
          created_by: string | null
          exam_path: string
          id: string
          question_count: number | null
          question_marks: Json | null
          title: string
        }
        ComputedFields: never
        Insert: {
          answer_path: string
          chapter?: string
          course_id: string
          created_at?: string
          created_by?: string | null
          exam_path: string
          id?: string
          question_count?: number | null
          question_marks?: Json | null
          title: string
        }
        Update: {
          answer_path?: string
          chapter?: string
          course_id?: string
          created_at?: string
          created_by?: string | null
          exam_path?: string
          id?: string
          question_count?: number | null
          question_marks?: Json | null
          title?: string
        }
        Relationships: []
      }
      course_pack_completions: {
        Row: {
          completed_at: string
          pack_id: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          pack_id: string
          subject: string
          user_id: string
        }
        Update: {
          completed_at?: string
          pack_id?: string
          subject?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_pack_completions_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "question_bank_pdfs"
            referencedColumns: ["id"]
          },
        ]
      }
      course_playlists: {
        Row: {
          course_id: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          playlist_id: string | null
          title: string
          updated_at: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          playlist_id?: string | null
          title: string
          updated_at?: string
          video_id?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          playlist_id?: string | null
          title?: string
          updated_at?: string
          video_id?: string | null
        }
        Relationships: []
      }
      course_students: {
        Row: {
          created_at: string
          full_name: string
          telegram_username: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          telegram_username: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          telegram_username?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      course_teachers: {
        Row: {
          course_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_teachers_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_video_views: {
        Row: {
          completed: boolean
          course_id: string
          id: string
          last_seen_at: string
          max_percent: number
          opened_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          course_id: string
          id?: string
          last_seen_at?: string
          max_percent?: number
          opened_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          completed?: boolean
          course_id?: string
          id?: string
          last_seen_at?: string
          max_percent?: number
          opened_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_video_views_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_video_views_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "course_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      course_videos: {
        Row: {
          bunny_library_id: string
          bunny_video_guid: string
          chapter_id: string
          course_id: string
          created_at: string
          created_by: string | null
          description: string | null
          duration_sec: number | null
          id: string
          is_published: boolean
          sort_order: number
          thumbnail_url: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bunny_library_id: string
          bunny_video_guid: string
          chapter_id: string
          course_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_sec?: number | null
          id?: string
          is_published?: boolean
          sort_order?: number
          thumbnail_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          bunny_library_id?: string
          bunny_video_guid?: string
          chapter_id?: string
          course_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_sec?: number | null
          id?: string
          is_published?: boolean
          sort_order?: number
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_videos_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "course_chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_videos_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          cover_url: string | null
          created_at: string
          description_ar: string | null
          description_en: string | null
          id: string
          is_published: boolean
          slug: string
          title_ar: string
          title_en: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_url?: string | null
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          id?: string
          is_published?: boolean
          slug: string
          title_ar: string
          title_en: string
          updated_at?: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          id?: string
          is_published?: boolean
          slug?: string
          title_ar?: string
          title_en?: string
          updated_at?: string
        }
        Relationships: []
      }
      cup_captains: {
        Row: {
          house: number
          leader: string
        }
        ComputedFields: never
        Insert: {
          house: number
          leader: string
        }
        Update: {
          house?: number
          leader?: string
        }
        Relationships: []
      }
      cup_members: {
        Row: {
          house: number
          joined_at: string
          user_id: string
          wearing: boolean
        }
        ComputedFields: never
        Insert: {
          house: number
          joined_at?: string
          user_id: string
          wearing?: boolean
        }
        Update: {
          house?: number
          joined_at?: string
          user_id?: string
          wearing?: boolean
        }
        Relationships: []
      }
      custom_flashcards: {
        Row: {
          answer: string
          approved: boolean
          chapter: string
          created_at: string
          created_by: string | null
          delete_requested_at: string | null
          delete_requested_by: string | null
          id: string
          language: string
          question: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          approved?: boolean
          chapter: string
          created_at?: string
          created_by?: string | null
          delete_requested_at?: string | null
          delete_requested_by?: string | null
          id?: string
          language?: string
          question: string
          subject: string
        }
        Update: {
          answer?: string
          approved?: boolean
          chapter?: string
          created_at?: string
          created_by?: string | null
          delete_requested_at?: string | null
          delete_requested_by?: string | null
          id?: string
          language?: string
          question?: string
          subject?: string
        }
        Relationships: []
      }
      daily_games: {
        Row: {
          day: number
          engine: string
          month_key: string
          spec: NonNullable<Json>
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          day: number
          engine: string
          month_key: string
          spec?: NonNullable<Json>
          subject: string
          updated_at?: string
        }
        Update: {
          day?: number
          engine?: string
          month_key?: string
          spec?: NonNullable<Json>
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      daily_reports: {
        Row: {
          ai_plan: Json | null
          ai_strengths: Json | null
          ai_summary: string | null
          ai_weaknesses: Json | null
          created_at: string
          focused_minutes: number
          id: string
          language: string
          missions_completed: number
          points_earned: number
          report_date: string
          sessions_count: number
          subjects_breakdown: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_plan?: Json | null
          ai_strengths?: Json | null
          ai_summary?: string | null
          ai_weaknesses?: Json | null
          created_at?: string
          focused_minutes?: number
          id?: string
          language?: string
          missions_completed?: number
          points_earned?: number
          report_date: string
          sessions_count?: number
          subjects_breakdown?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_plan?: Json | null
          ai_strengths?: Json | null
          ai_summary?: string | null
          ai_weaknesses?: Json | null
          created_at?: string
          focused_minutes?: number
          id?: string
          language?: string
          missions_completed?: number
          points_earned?: number
          report_date?: string
          sessions_count?: number
          subjects_breakdown?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      edge_rate_limits: {
        Row: {
          bucket_key: string
          feature: string
          id: number
          request_count: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket_key: string
          feature: string
          id?: number
          request_count?: number
          window_start?: string
        }
        Update: {
          bucket_key?: string
          feature?: string
          id?: number
          request_count?: number
          window_start?: string
        }
        Relationships: []
      }
      eidiytak_contest: {
        Row: {
          ends_at: string
          finalized_at: string | null
          refreshed_at: string | null
          singleton: boolean
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          finalized_at?: string | null
          refreshed_at?: string | null
          singleton?: boolean
          starts_at: string
        }
        Update: {
          ends_at?: string
          finalized_at?: string | null
          refreshed_at?: string | null
          singleton?: boolean
          starts_at?: string
        }
        Relationships: []
      }
      eidiytak_members: {
        Row: {
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          user_id: string
        }
        Update: {
          joined_at?: string
          user_id?: string
        }
        Relationships: []
      }
      eidiytak_results: {
        Row: {
          place: number
          seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          place: number
          seconds: number
          user_id: string
        }
        Update: {
          place?: number
          seconds?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "eidiytak_results_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "eidiytak_members"
            referencedColumns: ["user_id"]
          },
        ]
      }
      eidiytak_room_bonus_evidence: {
        Row: {
          confirmed_periods: unknown
          last_presence_at: string | null
          last_presence_running: boolean
          last_timer_started_at: string | null
          membership_periods: unknown
          selected_from: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confirmed_periods?: unknown
          last_presence_at?: string | null
          last_presence_running?: boolean
          last_timer_started_at?: string | null
          membership_periods?: unknown
          selected_from?: string | null
          user_id: string
        }
        Update: {
          confirmed_periods?: unknown
          last_presence_at?: string | null
          last_presence_running?: boolean
          last_timer_started_at?: string | null
          membership_periods?: unknown
          selected_from?: string | null
          user_id?: string
        }
        Relationships: []
      }
      english_lecture_question_cache: {
        Row: {
          created_at: string
          notes_parts: NonNullable<Json>
          source_hash: string
          teacher_id: string
          topic_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          notes_parts: NonNullable<Json>
          source_hash: string
          teacher_id: string
          topic_key: string
        }
        Update: {
          created_at?: string
          notes_parts?: NonNullable<Json>
          source_hash?: string
          teacher_id?: string
          topic_key?: string
        }
        Relationships: []
      }
      english_reading_trials: {
        Row: {
          expires_at: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string
          started_at?: string
          user_id: string
        }
        Update: {
          expires_at?: string
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          created_at: string
          event_name: string
          id: string
          metadata: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_name: string
          id?: string
          metadata?: NonNullable<Json>
          user_id?: string
        }
        Update: {
          created_at?: string
          event_name?: string
          id?: string
          metadata?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      excellence_league_config: {
        Row: {
          cached_at: string | null
          cached_rows: NonNullable<Json>
          ends_at: string | null
          id: boolean
          starts_at: string | null
        }
        ComputedFields: never
        Insert: {
          cached_at?: string | null
          cached_rows?: NonNullable<Json>
          ends_at?: string | null
          id?: boolean
          starts_at?: string | null
        }
        Update: {
          cached_at?: string | null
          cached_rows?: NonNullable<Json>
          ends_at?: string | null
          id?: boolean
          starts_at?: string | null
        }
        Relationships: []
      }
      excellence_league_members: {
        Row: {
          joined_at: string
          school_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          school_id: number
          user_id: string
        }
        Update: {
          joined_at?: string
          school_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "excellence_league_members_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "excellence_league_schools"
            referencedColumns: ["id"]
          },
        ]
      }
      excellence_league_school_requests: {
        Row: {
          governorate: string
          name: string
          requested_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          governorate: string
          name: string
          requested_at?: string
          user_id: string
        }
        Update: {
          governorate?: string
          name?: string
          requested_at?: string
          user_id?: string
        }
        Relationships: []
      }
      excellence_league_schools: {
        Row: {
          district: string
          governorate: string
          id: number
          name: string
        }
        ComputedFields: never
        Insert: {
          district?: string
          governorate: string
          id?: number
          name: string
        }
        Update: {
          district?: string
          governorate?: string
          id?: number
          name?: string
        }
        Relationships: []
      }
      feature_announcements: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          desc_ar: string
          desc_en: string
          id: string
          kind: string
          link_url: string | null
          sort_order: number
          title_ar: string
          title_en: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          desc_ar?: string
          desc_en?: string
          id?: string
          kind?: string
          link_url?: string | null
          sort_order?: number
          title_ar: string
          title_en: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          desc_ar?: string
          desc_en?: string
          id?: string
          kind?: string
          link_url?: string | null
          sort_order?: number
          title_ar?: string
          title_en?: string
          updated_at?: string
        }
        Relationships: []
      }
      feature_unlocks: {
        Row: {
          created_at: string
          display_name_ar: string
          display_name_en: string
          feature_key: string
          icon: string
          sort_order: number
          unlock_threshold: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name_ar: string
          display_name_en: string
          feature_key: string
          icon?: string
          sort_order: number
          unlock_threshold: number
        }
        Update: {
          created_at?: string
          display_name_ar?: string
          display_name_en?: string
          feature_key?: string
          icon?: string
          sort_order?: number
          unlock_threshold?: number
        }
        Relationships: []
      }
      feature_usage: {
        Row: {
          created_at: string
          feature: string
          id: string
          used_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature: string
          id?: string
          used_on?: string
          user_id: string
        }
        Update: {
          created_at?: string
          feature?: string
          id?: string
          used_on?: string
          user_id?: string
        }
        Relationships: []
      }
      flashcard_reviews: {
        Row: {
          answer: string
          card_key: string
          chapter: string
          created_at: string
          due_at: string
          ease: number
          id: string
          interval_days: number
          language: string
          lapses: number
          last_rating: string | null
          last_reviewed_at: string | null
          question: string
          reps: number
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          card_key: string
          chapter: string
          created_at?: string
          due_at?: string
          ease?: number
          id?: string
          interval_days?: number
          language?: string
          lapses?: number
          last_rating?: string | null
          last_reviewed_at?: string | null
          question: string
          reps?: number
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answer?: string
          card_key?: string
          chapter?: string
          created_at?: string
          due_at?: string
          ease?: number
          id?: string
          interval_days?: number
          language?: string
          lapses?: number
          last_rating?: string | null
          last_reviewed_at?: string | null
          question?: string
          reps?: number
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      french_flashcard_overrides: {
        Row: {
          answer: string
          card_index: number
          chapter: number
          created_at: string
          hidden: boolean
          id: string
          question: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          answer: string
          card_index: number
          chapter: number
          created_at?: string
          hidden?: boolean
          id?: string
          question: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          answer?: string
          card_index?: number
          chapter?: number
          created_at?: string
          hidden?: boolean
          id?: string
          question?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      french_flashcard_staff: {
        Row: {
          created_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
        }
        Update: {
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      inactivity_push_log: {
        Row: {
          batch_id: string
          claimed_at: string
          last_activity_at: string
          sent_at: string | null
          stage: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          claimed_at?: string
          last_activity_at: string
          sent_at?: string | null
          stage: string
          status?: string
          user_id: string
        }
        Update: {
          batch_id?: string
          claimed_at?: string
          last_activity_at?: string
          sent_at?: string | null
          stage?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      join_requests: {
        Row: {
          created_at: string
          full_name: string
          id: string
          notified: boolean
          notify_error: string | null
          teacher_name: string
          telegram_username: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          notified?: boolean
          notify_error?: string | null
          teacher_name: string
          telegram_username: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          notified?: boolean
          notify_error?: string | null
          teacher_name?: string
          telegram_username?: string
          updated_at?: string
        }
        Relationships: []
      }
      literature_access_codes: {
        Row: {
          code_hash: string
          code_hint: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          label: string
          max_uses: number
          revoked: boolean
          uses: number
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          code_hint?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          label?: string
          max_uses: number
          revoked?: boolean
          uses?: number
        }
        Update: {
          code_hash?: string
          code_hint?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          label?: string
          max_uses?: number
          revoked?: boolean
          uses?: number
        }
        Relationships: []
      }
      literature_code_attempts: {
        Row: {
          attempts: number
          user_id: string
          window_end: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          user_id: string
          window_end: string
        }
        Update: {
          attempts?: number
          user_id?: string
          window_end?: string
        }
        Relationships: []
      }
      literature_enrollments: {
        Row: {
          code_id: string
          created_at: string
          expires_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_id: string
          created_at?: string
          expires_at?: string | null
          user_id: string
        }
        Update: {
          code_id?: string
          created_at?: string
          expires_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "literature_enrollments_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "literature_access_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      literature_exams: {
        Row: {
          chapter: string
          created_at: string
          created_by: string | null
          file_path: string
          id: string
          is_published: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          chapter?: string
          created_at?: string
          created_by?: string | null
          file_path: string
          id?: string
          is_published?: boolean
          title: string
        }
        Update: {
          chapter?: string
          created_at?: string
          created_by?: string | null
          file_path?: string
          id?: string
          is_published?: boolean
          title?: string
        }
        Relationships: []
      }
      literature_mcq_attempts: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          id: string
          score: number
          set_id: string
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers: NonNullable<Json>
          created_at?: string
          id?: string
          score: number
          set_id: string
          total: number
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          id?: string
          score?: number
          set_id?: string
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "literature_mcq_attempts_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "literature_mcq_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      literature_mcq_sets: {
        Row: {
          chapter: string
          created_at: string
          created_by: string | null
          id: string
          is_published: boolean
          questions: NonNullable<Json>
          requested_count: number
          source_name: string
          title: string
        }
        ComputedFields: never
        Insert: {
          chapter?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          questions: NonNullable<Json>
          requested_count: number
          source_name: string
          title: string
        }
        Update: {
          chapter?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          questions?: NonNullable<Json>
          requested_count?: number
          source_name?: string
          title?: string
        }
        Relationships: []
      }
      malazam: {
        Row: {
          cover_path: string
          created_at: string
          created_by: string | null
          file_path: string
          id: string
          is_published: boolean
          library_section: string
          name: string
          sort_order: number
          subject: string
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_path: string
          created_at?: string
          created_by?: string | null
          file_path: string
          id?: string
          is_published?: boolean
          library_section?: string
          name: string
          sort_order?: number
          subject: string
          topic: string
          updated_at?: string
        }
        Update: {
          cover_path?: string
          created_at?: string
          created_by?: string | null
          file_path?: string
          id?: string
          is_published?: boolean
          library_section?: string
          name?: string
          sort_order?: number
          subject?: string
          topic?: string
          updated_at?: string
        }
        Relationships: []
      }
      malazam_downloads: {
        Row: {
          downloaded_at: string
          id: number
          malzama_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          downloaded_at?: string
          id?: number
          malzama_id: string
          user_id: string
        }
        Update: {
          downloaded_at?: string
          id?: number
          malzama_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "malazam_downloads_malzama_id_fkey"
            columns: ["malzama_id"]
            isOneToOne: false
            referencedRelation: "malazam"
            referencedColumns: ["id"]
          },
        ]
      }
      mcq_bank_review_attempts: {
        Row: {
          attempt_count: number
          first_attempt_at: string
          last_answer_correct: boolean
          last_attempt_at: string
          next_review_at: string | null
          question_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          first_attempt_at?: string
          last_answer_correct?: boolean
          last_attempt_at?: string
          next_review_at?: string | null
          question_id: string
          user_id: string
        }
        Update: {
          attempt_count?: number
          first_attempt_at?: string
          last_answer_correct?: boolean
          last_attempt_at?: string
          next_review_at?: string | null
          question_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mcq_bank_review_attempts_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "mcq_banks"
            referencedColumns: ["id"]
          },
        ]
      }
      mcq_banks: {
        Row: {
          answer_index: number
          chapter: number
          chapter_title: string | null
          choices: NonNullable<Json>
          created_at: string
          created_by: string | null
          difficulty: string
          explanation: string | null
          id: string
          language: string
          question: string
          section: string | null
          sort_order: number
          source: string | null
          subject: string
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer_index?: number
          chapter?: number
          chapter_title?: string | null
          choices?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          difficulty?: string
          explanation?: string | null
          id?: string
          language?: string
          question: string
          section?: string | null
          sort_order?: number
          source?: string | null
          subject: string
          tags?: string[]
          updated_at?: string
        }
        Update: {
          answer_index?: number
          chapter?: number
          chapter_title?: string | null
          choices?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          difficulty?: string
          explanation?: string | null
          id?: string
          language?: string
          question?: string
          section?: string | null
          sort_order?: number
          source?: string | null
          subject?: string
          tags?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      ministerial_daily_solved: {
        Row: {
          chapter: string
          created_at: string
          good: boolean
          question_key: string
          study_day: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chapter: string
          created_at?: string
          good: boolean
          question_key: string
          study_day: string
          subject: string
          user_id: string
        }
        Update: {
          chapter?: string
          created_at?: string
          good?: boolean
          question_key?: string
          study_day?: string
          subject?: string
          user_id?: string
        }
        Relationships: []
      }
      mission_progress: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          subject: string
          topic_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          id?: string
          subject: string
          topic_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          subject?: string
          topic_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mutamayiz_credit_reservations: {
        Row: {
          created_at: string
          id: string
          reserved_micros: number
          settled: boolean
          user_id: string
          window_started_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reserved_micros: number
          settled?: boolean
          user_id: string
          window_started_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          reserved_micros?: number
          settled?: boolean
          user_id?: string
          window_started_at?: string | null
        }
        Relationships: []
      }
      mutamayiz_free_credit_usage: {
        Row: {
          message_count: number
          message_day: string | null
          used_micros: number
          user_id: string
          window_started_at: string | null
        }
        ComputedFields: never
        Insert: {
          message_count?: number
          message_day?: string | null
          used_micros?: number
          user_id: string
          window_started_at?: string | null
        }
        Update: {
          message_count?: number
          message_day?: string | null
          used_micros?: number
          user_id?: string
          window_started_at?: string | null
        }
        Relationships: []
      }
      my_mistakes: {
        Row: {
          chapter: string | null
          choices: NonNullable<Json>
          correct_answer: string | null
          created_at: string
          explanation: string | null
          id: string
          language: string | null
          next_review_at: string
          question: string
          ref_id: string | null
          resolved: boolean
          source: string
          subject: string | null
          times_redone: number
          times_wrong: number
          updated_at: string
          user_answer: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chapter?: string | null
          choices?: NonNullable<Json>
          correct_answer?: string | null
          created_at?: string
          explanation?: string | null
          id?: string
          language?: string | null
          next_review_at?: string
          question: string
          ref_id?: string | null
          resolved?: boolean
          source: string
          subject?: string | null
          times_redone?: number
          times_wrong?: number
          updated_at?: string
          user_answer?: string | null
          user_id: string
        }
        Update: {
          chapter?: string | null
          choices?: NonNullable<Json>
          correct_answer?: string | null
          created_at?: string
          explanation?: string | null
          id?: string
          language?: string | null
          next_review_at?: string
          question?: string
          ref_id?: string | null
          resolved?: boolean
          source?: string
          subject?: string | null
          times_redone?: number
          times_wrong?: number
          updated_at?: string
          user_answer?: string | null
          user_id?: string
        }
        Relationships: []
      }
      nadawi_contest_attempts: {
        Row: {
          answers: NonNullable<Json>
          completed_at: string | null
          elapsed_ms: number | null
          id: string
          items: NonNullable<Json>
          question_index: number
          question_started_at: string
          score: number
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          elapsed_ms?: number | null
          id?: string
          items: NonNullable<Json>
          question_index?: number
          question_started_at: string
          score?: number
          started_at: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          elapsed_ms?: number | null
          id?: string
          items?: NonNullable<Json>
          question_index?: number
          question_started_at?: string
          score?: number
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nadawi_contest_questions: {
        Row: {
          id: string
          item: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id: string
          item: NonNullable<Json>
        }
        Update: {
          id?: string
          item?: NonNullable<Json>
        }
        Relationships: []
      }
      nadawi_contest_test_attempts: {
        Row: {
          answers: NonNullable<Json>
          completed_at: string | null
          elapsed_ms: number | null
          id: string
          items: NonNullable<Json>
          question_index: number
          question_started_at: string
          score: number
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          elapsed_ms?: number | null
          id?: string
          items: NonNullable<Json>
          question_index?: number
          question_started_at: string
          score?: number
          started_at: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          elapsed_ms?: number | null
          id?: string
          items?: NonNullable<Json>
          question_index?: number
          question_started_at?: string
          score?: number
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      news: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          image_path: string | null
          link: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          image_path?: string | null
          link?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          image_path?: string | null
          link?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      notebooks: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          name: string
          position: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          position?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          position?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notes: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          icon: string | null
          id: string
          notebook_id: string | null
          parent_id: string | null
          position: number
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          icon?: string | null
          id?: string
          notebook_id?: string | null
          parent_id?: string | null
          position?: number
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          icon?: string | null
          id?: string
          notebook_id?: string | null
          parent_id?: string | null
          position?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          link: string | null
          link_updated_at: string | null
          push_sent: boolean
          telegram_sent: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          link?: string | null
          link_updated_at?: string | null
          push_sent?: boolean
          telegram_sent?: boolean
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          link?: string | null
          link_updated_at?: string | null
          push_sent?: boolean
          telegram_sent?: boolean
          title?: string
        }
        Relationships: []
      }
      noura_contest_attempts: {
        Row: {
          answered_count: number
          completed_at: string | null
          curriculum: string
          deadline_at: string
          id: string
          participant_name: string
          question_set: number
          questions: NonNullable<Json>
          score: number
          seconds_per_question: number | null
          started_at: string
          telegram_username: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered_count?: number
          completed_at?: string | null
          curriculum: string
          deadline_at: string
          id?: string
          participant_name: string
          question_set?: number
          questions: NonNullable<Json>
          score?: number
          seconds_per_question?: number | null
          started_at: string
          telegram_username: string
          user_id: string
        }
        Update: {
          answered_count?: number
          completed_at?: string | null
          curriculum?: string
          deadline_at?: string
          id?: string
          participant_name?: string
          question_set?: number
          questions?: NonNullable<Json>
          score?: number
          seconds_per_question?: number | null
          started_at?: string
          telegram_username?: string
          user_id?: string
        }
        Relationships: []
      }
      noura_contest_questions: {
        Row: {
          ar: NonNullable<Json>
          en: NonNullable<Json>
          position: number
        }
        ComputedFields: never
        Insert: {
          ar: NonNullable<Json>
          en: NonNullable<Json>
          position: number
        }
        Update: {
          ar?: NonNullable<Json>
          en?: NonNullable<Json>
          position?: number
        }
        Relationships: []
      }
      paper_review_exercises: {
        Row: {
          chapter_key: string
          content: NonNullable<Json>
          curriculum: string
          display_order: number
          id: string
          published: boolean
          source_reference: string | null
          subject: string
        }
        ComputedFields: never
        Insert: {
          chapter_key: string
          content: NonNullable<Json>
          curriculum?: string
          display_order?: number
          id: string
          published?: boolean
          source_reference?: string | null
          subject: string
        }
        Update: {
          chapter_key?: string
          content?: NonNullable<Json>
          curriculum?: string
          display_order?: number
          id?: string
          published?: boolean
          source_reference?: string | null
          subject?: string
        }
        Relationships: []
      }
      paper_reviews: {
        Row: {
          completed_at: string | null
          created_at: string
          free_day: string | null
          image_digest: string
          lease_id: string
          practice_passed_at: string | null
          report: Json | null
          request_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          free_day?: string | null
          image_digest: string
          lease_id?: string
          practice_passed_at?: string | null
          report?: Json | null
          request_id: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          free_day?: string | null
          image_digest?: string
          lease_id?: string
          practice_passed_at?: string | null
          report?: Json | null
          request_id?: string
          user_id?: string
        }
        Relationships: []
      }
      parent_follow_links: {
        Row: {
          access_code: string
          created_at: string
          enabled: boolean
          id: string
          parent_name: string | null
          revoked_at: string | null
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_code?: string
          created_at?: string
          enabled?: boolean
          id?: string
          parent_name?: string | null
          revoked_at?: string | null
          token: string
          user_id: string
        }
        Update: {
          access_code?: string
          created_at?: string
          enabled?: boolean
          id?: string
          parent_name?: string | null
          revoked_at?: string | null
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      parent_student_notes: {
        Row: {
          created_at: string
          id: string
          link_id: string
          note_text: string
          student_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          link_id: string
          note_text: string
          student_user_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          link_id?: string
          note_text?: string
          student_user_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_student_notes_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "parent_follow_links"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_student_score_balances: {
        Row: {
          created_at: string
          link_id: string
          score: number
          student_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          link_id: string
          score?: number
          student_user_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          link_id?: string
          score?: number
          student_user_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_student_score_balances_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: true
            referencedRelation: "parent_follow_links"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_student_scores: {
        Row: {
          created_at: string
          id: string
          link_id: string
          max_score: number
          note: string | null
          score: number
          student_user_id: string
          subject: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          link_id: string
          max_score: number
          note?: string | null
          score: number
          student_user_id: string
          subject: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          link_id?: string
          max_score?: number
          note?: string | null
          score?: number
          student_user_id?: string
          subject?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_student_scores_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "parent_follow_links"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          created_at: string
          environment: string
          event_id: string | null
          event_type: string
          id: string
          paddle_customer_id: string | null
          paddle_subscription_id: string | null
          payload: NonNullable<Json>
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment?: string
          event_id?: string | null
          event_type: string
          id?: string
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          payload: NonNullable<Json>
          user_id?: string | null
        }
        Update: {
          created_at?: string
          environment?: string
          event_id?: string | null
          event_type?: string
          id?: string
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          payload?: NonNullable<Json>
          user_id?: string | null
        }
        Relationships: []
      }
      platform_teachers: {
        Row: {
          background_image_path: string
          background_image_url: string
          created_at: string
          created_by: string | null
          flashcard_list_ids: string[]
          id: string
          is_published: boolean
          name: string
          sort_order: number
          tools: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          background_image_path: string
          background_image_url: string
          created_at?: string
          created_by?: string | null
          flashcard_list_ids?: string[]
          id?: string
          is_published?: boolean
          name: string
          sort_order?: number
          tools?: string[]
          updated_at?: string
        }
        Update: {
          background_image_path?: string
          background_image_url?: string
          created_at?: string
          created_by?: string | null
          flashcard_list_ids?: string[]
          id?: string
          is_published?: boolean
          name?: string
          sort_order?: number
          tools?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      player_lectures: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          published: boolean
          sort_order: number
          subject: string | null
          title: string
          updated_at: string
          video_id: string
          youtube_url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          published?: boolean
          sort_order?: number
          subject?: string | null
          title: string
          updated_at?: string
          video_id: string
          youtube_url: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          published?: boolean
          sort_order?: number
          subject?: string | null
          title?: string
          updated_at?: string
          video_id?: string
          youtube_url?: string
        }
        Relationships: []
      }
      player_teachers: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          playlist_id: string
          playlist_url: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          playlist_id: string
          playlist_url?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          playlist_id?: string
          playlist_url?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      podcast_segments: {
        Row: {
          answer_key: string
          checkpoint_prompt: string
          completed_at: string | null
          correction_audio_url: string | null
          correction_text: string | null
          created_at: string
          id: string
          narration_audio_url: string | null
          narration_text: string
          segment_order: number
          session_id: string
          student_answer_audio_url: string | null
          student_answer_text: string | null
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          answer_key: string
          checkpoint_prompt: string
          completed_at?: string | null
          correction_audio_url?: string | null
          correction_text?: string | null
          created_at?: string
          id?: string
          narration_audio_url?: string | null
          narration_text: string
          segment_order: number
          session_id: string
          student_answer_audio_url?: string | null
          student_answer_text?: string | null
          verdict?: string | null
        }
        Update: {
          answer_key?: string
          checkpoint_prompt?: string
          completed_at?: string | null
          correction_audio_url?: string | null
          correction_text?: string | null
          created_at?: string
          id?: string
          narration_audio_url?: string | null
          narration_text?: string
          segment_order?: number
          session_id?: string
          student_answer_audio_url?: string | null
          student_answer_text?: string | null
          verdict?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "podcast_segments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "podcast_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      podcast_sessions: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          status: string
          subject: string | null
          title: string | null
          updated_at: string
          user_id: string
          voice_id: string
          youtube_url: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          status?: string
          subject?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
          voice_id: string
          youtube_url: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          status?: string
          subject?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
          voice_id?: string
          youtube_url?: string
        }
        Relationships: []
      }
      point_redemptions: {
        Row: {
          created_at: string
          id: string
          points_spent: number
          reward: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          points_spent: number
          reward: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          points_spent?: number
          reward?: string
          user_id?: string
        }
        Relationships: []
      }
      poll_option_requests: {
        Row: {
          created_at: string
          guest_key: string | null
          id: string
          image_path: string | null
          label: string
          poll_id: string
          requested_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          guest_key?: string | null
          id?: string
          image_path?: string | null
          label: string
          poll_id: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          guest_key?: string | null
          id?: string
          image_path?: string | null
          label?: string
          poll_id?: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_option_requests_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_options: {
        Row: {
          created_at: string
          created_by: string | null
          guest_key: string | null
          id: string
          image_path: string | null
          label: string
          poll_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          guest_key?: string | null
          id?: string
          image_path?: string | null
          label: string
          poll_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          guest_key?: string | null
          id?: string
          image_path?: string | null
          label?: string
          poll_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_votes: {
        Row: {
          created_at: string
          guest_key: string | null
          id: string
          option_id: string
          poll_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          guest_key?: string | null
          id?: string
          option_id: string
          poll_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          guest_key?: string | null
          id?: string
          option_id?: string
          poll_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      polls: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          question: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          question: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          question?: string
          updated_at?: string
        }
        Relationships: []
      }
      premium_promo_codes: {
        Row: {
          code: string
          created_at: string
          duration_amount: number | null
          duration_months: number | null
          duration_seconds: number | null
          duration_unit: string | null
          expires_at: string
          grants_full_access: boolean
          id: string
          is_active: boolean
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          duration_amount?: number | null
          duration_months?: number | null
          duration_seconds?: number | null
          duration_unit?: string | null
          expires_at: string
          grants_full_access?: boolean
          id: string
          is_active?: boolean
          starts_at: string
        }
        Update: {
          code?: string
          created_at?: string
          duration_amount?: number | null
          duration_months?: number | null
          duration_seconds?: number | null
          duration_unit?: string | null
          expires_at?: string
          grants_full_access?: boolean
          id?: string
          is_active?: boolean
          starts_at?: string
        }
        Relationships: []
      }
      premium_promo_redemptions: {
        Row: {
          campaign_id: string
          redeemed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          redeemed_at?: string
          user_id: string
        }
        Update: {
          campaign_id?: string
          redeemed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "premium_promo_redemptions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "premium_promo_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          bio: string | null
          character: Json | null
          created_at: string
          display_name: string
          gender: string | null
          id: string
          show_study_hours: boolean
          socials: NonNullable<Json>
          source: string | null
          updated_at: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          character?: Json | null
          created_at?: string
          display_name?: string
          gender?: string | null
          id?: string
          show_study_hours?: boolean
          socials?: NonNullable<Json>
          source?: string | null
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          bio?: string | null
          character?: Json | null
          created_at?: string
          display_name?: string
          gender?: string | null
          id?: string
          show_study_hours?: boolean
          socials?: NonNullable<Json>
          source?: string | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      psych_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          id: string
          platform: string | null
          token: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          platform?: string | null
          token: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string | null
          token?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      question_bank_pdfs: {
        Row: {
          chapter_key: string | null
          created_at: string
          id: string
          is_published: boolean
          subject: string
          title: string
        }
        ComputedFields: never
        Insert: {
          chapter_key?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          subject: string
          title: string
        }
        Update: {
          chapter_key?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          subject?: string
          title?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          code: string
          created_at: string
          id: string
          referred_id: string
          referrer_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          referred_id: string
          referrer_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          referred_id?: string
          referrer_id?: string
        }
        Relationships: []
      }
      request_rate_limits: {
        Row: {
          feature: string
          id: string
          requested_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          feature: string
          id?: string
          requested_at?: string
          user_id: string
        }
        Update: {
          feature?: string
          id?: string
          requested_at?: string
          user_id?: string
        }
        Relationships: []
      }
      scheduled_push_log: {
        Row: {
          batch_id: string
          claimed_at: string
          reminder_day: string
          reminder_type: string
          sent_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          claimed_at?: string
          reminder_day: string
          reminder_type: string
          sent_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          batch_id?: string
          claimed_at?: string
          reminder_day?: string
          reminder_type?: string
          sent_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      science_sources: {
        Row: {
          academic_year: string
          book_edition: string | null
          book_title: string | null
          book_url: string | null
          chapter: string | null
          classification: string | null
          classification_url: string | null
          created_at: string
          created_by: string | null
          curriculum: string
          exams: NonNullable<Json>
          excerpt: string
          id: string
          pdf_page: number | null
          printed_page: number | null
          question: string
          search_vector: unknown
          subject: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          book_edition?: string | null
          book_title?: string | null
          book_url?: string | null
          chapter?: string | null
          classification?: string | null
          classification_url?: string | null
          created_at?: string
          created_by?: string | null
          curriculum: string
          exams?: NonNullable<Json>
          excerpt: string
          id?: string
          pdf_page?: number | null
          printed_page?: number | null
          question: string
          search_vector?: never
          subject: string
          verified?: boolean
        }
        Update: {
          academic_year?: string
          book_edition?: string | null
          book_title?: string | null
          book_url?: string | null
          chapter?: string | null
          classification?: string | null
          classification_url?: string | null
          created_at?: string
          created_by?: string | null
          curriculum?: string
          exams?: NonNullable<Json>
          excerpt?: string
          id?: string
          pdf_page?: number | null
          printed_page?: number | null
          question?: string
          search_vector?: never
          subject?: string
          verified?: boolean
        }
        Relationships: []
      }
      session_daily_rank_days: {
        Row: {
          captured_at: string
          day: string
        }
        ComputedFields: never
        Insert: {
          captured_at: string
          day: string
        }
        Update: {
          captured_at?: string
          day?: string
        }
        Relationships: []
      }
      session_daily_rank_entries: {
        Row: {
          day: string
          place: number
          seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          place: number
          seconds: number
          user_id: string
        }
        Update: {
          day?: string
          place?: number
          seconds?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_daily_rank_entries_day_fkey"
            columns: ["day"]
            isOneToOne: false
            referencedRelation: "session_daily_rank_days"
            referencedColumns: ["day"]
          },
        ]
      }
      session_royale_answers: {
        Row: {
          choice: number
          correct: boolean
          question_index: number
          round_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          choice: number
          correct: boolean
          question_index: number
          round_id: string
          user_id: string
        }
        Update: {
          choice?: number
          correct?: boolean
          question_index?: number
          round_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_royale_answers_round_id_user_id_fkey"
            columns: ["round_id", "user_id"]
            isOneToOne: false
            referencedRelation: "session_royale_players"
            referencedColumns: ["round_id", "user_id"]
          },
        ]
      }
      session_royale_players: {
        Row: {
          name: string
          round_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          name: string
          round_id: string
          user_id: string
        }
        Update: {
          name?: string
          round_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_royale_players_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "session_royales"
            referencedColumns: ["id"]
          },
        ]
      }
      session_royale_votes: {
        Row: {
          cast_at: string
          chapter: number
          language: string
          round_id: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cast_at?: string
          chapter: number
          language: string
          round_id: string
          subject: string
          user_id: string
        }
        Update: {
          cast_at?: string
          chapter?: number
          language?: string
          round_id?: string
          subject?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_royale_votes_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "session_royales"
            referencedColumns: ["id"]
          },
        ]
      }
      session_royales: {
        Row: {
          cancelled: boolean
          chapter: number | null
          expires_at: string
          host_id: string | null
          id: string
          language: string | null
          questions: NonNullable<Json>
          slot: string | null
          starts_at: string | null
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          cancelled?: boolean
          chapter?: number | null
          expires_at: string
          host_id?: string | null
          id?: string
          language?: string | null
          questions?: NonNullable<Json>
          slot?: string | null
          starts_at?: string | null
          subject?: string | null
        }
        Update: {
          cancelled?: boolean
          chapter?: number | null
          expires_at?: string
          host_id?: string | null
          id?: string
          language?: string | null
          questions?: NonNullable<Json>
          slot?: string | null
          starts_at?: string | null
          subject?: string | null
        }
        Relationships: []
      }
      session_telegram_posts: {
        Row: {
          kind: string
          slot: string
          state: string
          telegram_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          kind: string
          slot: string
          state?: string
          telegram_message_id?: string | null
        }
        Update: {
          kind?: string
          slot?: string
          state?: string
          telegram_message_id?: string | null
        }
        Relationships: []
      }
      signup_attribution: {
        Row: {
          code: string | null
          created_at: string
          id: string
          landing_path: string | null
          referrer: string | null
          src: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          id?: string
          landing_path?: string | null
          referrer?: string | null
          src?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          code?: string | null
          created_at?: string
          id?: string
          landing_path?: string | null
          referrer?: string | null
          src?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      site_stats: {
        Row: {
          count: number
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          id: string
          updated_at?: string
        }
        Update: {
          count?: number
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      student_profile: {
        Row: {
          created_at: string
          exam_date: string | null
          onboarded: boolean
          study_window: string | null
          target_grade: number | null
          track: string | null
          updated_at: string
          user_id: string
          weak_subjects: string[] | null
          weekly_goal_hours: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exam_date?: string | null
          onboarded?: boolean
          study_window?: string | null
          target_grade?: number | null
          track?: string | null
          updated_at?: string
          user_id: string
          weak_subjects?: string[] | null
          weekly_goal_hours?: number | null
        }
        Update: {
          created_at?: string
          exam_date?: string | null
          onboarded?: boolean
          study_window?: string | null
          target_grade?: number | null
          track?: string | null
          updated_at?: string
          user_id?: string
          weak_subjects?: string[] | null
          weekly_goal_hours?: number | null
        }
        Relationships: []
      }
      student_study_focus: {
        Row: {
          subject: string
          topic_keys: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          subject: string
          topic_keys: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          subject?: string
          topic_keys?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      student_todos: {
        Row: {
          items: NonNullable<Json>
          updated_at: string
          user_id: string
          week_key: string | null
        }
        ComputedFields: never
        Insert: {
          items?: NonNullable<Json>
          updated_at?: string
          user_id: string
          week_key?: string | null
        }
        Update: {
          items?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          week_key?: string | null
        }
        Relationships: []
      }
      student_weakness_sessions: {
        Row: {
          detected_areas: NonNullable<Json>
          finished_at: string | null
          id: string
          iso_week: string
          messages: NonNullable<Json>
          started_at: string
          status: string
          updated_at: string
          user_id: string
          weak_areas: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          detected_areas?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          iso_week: string
          messages?: NonNullable<Json>
          started_at?: string
          status?: string
          updated_at?: string
          user_id: string
          weak_areas?: NonNullable<Json>
        }
        Update: {
          detected_areas?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          iso_week?: string
          messages?: NonNullable<Json>
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
          weak_areas?: NonNullable<Json>
        }
        Relationships: []
      }
      study_challenge_members: {
        Row: {
          challenge_id: string
          created_at: string
          invited_after_start: boolean
          invited_by: string
          joined_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge_id: string
          created_at?: string
          invited_after_start?: boolean
          invited_by: string
          joined_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          challenge_id?: string
          created_at?: string
          invited_after_start?: boolean
          invited_by?: string
          joined_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_challenge_members_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "study_challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      study_challenge_stakes: {
        Row: {
          challenge_id: string
          created_at: string
          points: number
          redemption_id: string | null
          settled_at: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge_id: string
          created_at?: string
          points: number
          redemption_id?: string | null
          settled_at?: string | null
          state?: string
          user_id: string
        }
        Update: {
          challenge_id?: string
          created_at?: string
          points?: number
          redemption_id?: string | null
          settled_at?: string | null
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_challenge_stakes_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "study_challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      study_challenges: {
        Row: {
          challenge_type: string
          created_at: string
          creator_id: string
          duration_days: number
          duration_hours: number
          ends_at: string
          id: string
          is_public: boolean
          lobby_expires_at: string | null
          public_period_key: string | null
          public_series: string | null
          require_recorded_focus: boolean | null
          room_state: string
          settled_at: string | null
          starts_at: string
          status: string
          title: string
          updated_at: string
          wager_points: number | null
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          challenge_type?: string
          created_at?: string
          creator_id: string
          duration_days?: number
          duration_hours?: number
          ends_at: string
          id?: string
          is_public?: boolean
          lobby_expires_at?: string | null
          public_period_key?: string | null
          public_series?: string | null
          require_recorded_focus?: boolean | null
          room_state?: string
          settled_at?: string | null
          starts_at?: string
          status?: string
          title: string
          updated_at?: string
          wager_points?: number | null
          winner_id?: string | null
        }
        Update: {
          challenge_type?: string
          created_at?: string
          creator_id?: string
          duration_days?: number
          duration_hours?: number
          ends_at?: string
          id?: string
          is_public?: boolean
          lobby_expires_at?: string | null
          public_period_key?: string | null
          public_series?: string | null
          require_recorded_focus?: boolean | null
          room_state?: string
          settled_at?: string | null
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
          wager_points?: number | null
          winner_id?: string | null
        }
        Relationships: []
      }
      study_flight_breaks: {
        Row: {
          ends_at: string
          flight_id: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          flight_id: string
          starts_at: string
        }
        Update: {
          ends_at?: string
          flight_id?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_flight_breaks_flight_id_fkey"
            columns: ["flight_id"]
            isOneToOne: false
            referencedRelation: "study_flights"
            referencedColumns: ["id"]
          },
        ]
      }
      study_flight_members: {
        Row: {
          accepted_at: string | null
          flight_id: string
          seat_number: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          flight_id: string
          seat_number: number
          status?: string
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          flight_id?: string
          seat_number?: number
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_flight_members_flight_id_fkey"
            columns: ["flight_id"]
            isOneToOne: false
            referencedRelation: "study_flights"
            referencedColumns: ["id"]
          },
        ]
      }
      study_flight_routes: {
        Row: {
          destination_id: string
          plan: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          destination_id: string
          plan: NonNullable<Json>
        }
        Update: {
          destination_id?: string
          plan?: NonNullable<Json>
        }
        Relationships: []
      }
      study_flight_study_credits: {
        Row: {
          destination_id: string
          period: unknown
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          destination_id: string
          period: unknown
          session_id?: string
          user_id: string
        }
        Update: {
          destination_id?: string
          period?: unknown
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_flight_study_credits_user_id_destination_id_fkey"
            columns: ["user_id", "destination_id"]
            isOneToOne: false
            referencedRelation: "study_flight_visits"
            referencedColumns: ["user_id", "destination_id"]
          },
        ]
      }
      study_flight_visits: {
        Row: {
          arrival_seen_at: string | null
          destination_id: string
          flight_id: string | null
          legacy_data: Json | null
          sold_at: string | null
          user_id: string
          visa_awarded_at: string | null
        }
        ComputedFields: never
        Insert: {
          arrival_seen_at?: string | null
          destination_id: string
          flight_id?: string | null
          legacy_data?: Json | null
          sold_at?: string | null
          user_id: string
          visa_awarded_at?: string | null
        }
        Update: {
          arrival_seen_at?: string | null
          destination_id?: string
          flight_id?: string | null
          legacy_data?: Json | null
          sold_at?: string | null
          user_id?: string
          visa_awarded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "study_flight_visits_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "study_flight_routes"
            referencedColumns: ["destination_id"]
          },
          {
            foreignKeyName: "study_flight_visits_flight_id_fkey"
            columns: ["flight_id"]
            isOneToOne: false
            referencedRelation: "study_flights"
            referencedColumns: ["id"]
          },
        ]
      }
      study_flights: {
        Row: {
          arrival_at: string
          check_in_at: string | null
          destination_id: string
          id: string
          owner_id: string
          paused_at: string | null
          paused_ms: number
          plan: NonNullable<Json>
          started_at: string
          study_legacy_paused_ms: number
        }
        ComputedFields: never
        Insert: {
          arrival_at: string
          check_in_at?: string | null
          destination_id: string
          id?: string
          owner_id: string
          paused_at?: string | null
          paused_ms?: number
          plan: NonNullable<Json>
          started_at?: string
          study_legacy_paused_ms?: number
        }
        Update: {
          arrival_at?: string
          check_in_at?: string | null
          destination_id?: string
          id?: string
          owner_id?: string
          paused_at?: string | null
          paused_ms?: number
          plan?: NonNullable<Json>
          started_at?: string
          study_legacy_paused_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "study_flights_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "study_flight_routes"
            referencedColumns: ["destination_id"]
          },
        ]
      }
      study_galaxy_guestbook: {
        Row: {
          created_at: string
          host_id: string
          stamp: string
          visit_day: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          host_id: string
          stamp: string
          visit_day: string
          visitor_id: string
        }
        Update: {
          created_at?: string
          host_id?: string
          stamp?: string
          visit_day?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_galaxy_guestbook_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "study_galaxy_worlds"
            referencedColumns: ["user_id"]
          },
        ]
      }
      study_galaxy_worlds: {
        Row: {
          biome: string
          earned: string[]
          galaxy_decor: NonNullable<Json>
          galaxy_revision: number
          galaxy_spent: number
          galaxy_upgrades: NonNullable<Json>
          placements: NonNullable<Json>
          seed: number
          user_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          biome: string
          earned?: string[]
          galaxy_decor?: NonNullable<Json>
          galaxy_revision?: number
          galaxy_spent?: number
          galaxy_upgrades?: NonNullable<Json>
          placements?: NonNullable<Json>
          seed: number
          user_id: string
          visibility?: string
        }
        Update: {
          biome?: string
          earned?: string[]
          galaxy_decor?: NonNullable<Json>
          galaxy_revision?: number
          galaxy_spent?: number
          galaxy_upgrades?: NonNullable<Json>
          placements?: NonNullable<Json>
          seed?: number
          user_id?: string
          visibility?: string
        }
        Relationships: []
      }
      study_hour_corrections: {
        Row: {
          approved_at: string
          contest_starts_at: string | null
          reason: string
          request_id: string
          seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          contest_starts_at?: string | null
          reason: string
          request_id: string
          seconds: number
          user_id: string
        }
        Update: {
          approved_at?: string
          contest_starts_at?: string | null
          reason?: string
          request_id?: string
          seconds?: number
          user_id?: string
        }
        Relationships: []
      }
      study_room_bans: {
        Row: {
          banned_by: string
          created_at: string
          display_name: string | null
          id: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_by: string
          created_at?: string
          display_name?: string | null
          id?: string
          room_id: string
          user_id: string
        }
        Update: {
          banned_by?: string
          created_at?: string
          display_name?: string | null
          id?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_room_bans_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "study_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      study_room_cheer_limits: {
        Row: {
          last_sent_at: string
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          last_sent_at: string
          recipient_id: string
          sender_id: string
        }
        Update: {
          last_sent_at?: string
          recipient_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      study_room_encouragements: {
        Row: {
          created_at: string
          recipient_id: string
          reward_points: number
          room_id: string
          seen_at: string | null
          sender_id: string
          sender_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          recipient_id: string
          reward_points?: number
          room_id: string
          seen_at?: string | null
          sender_id: string
          sender_name: string
        }
        Update: {
          created_at?: string
          recipient_id?: string
          reward_points?: number
          room_id?: string
          seen_at?: string | null
          sender_id?: string
          sender_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_room_encouragements_room_id_recipient_id_fkey"
            columns: ["room_id", "recipient_id"]
            isOneToOne: false
            referencedRelation: "study_room_members"
            referencedColumns: ["room_id", "user_id"]
          },
        ]
      }
      study_room_members: {
        Row: {
          display_name: string
          id: string
          joined_at: string
          last_seen_at: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          display_name?: string
          id?: string
          joined_at?: string
          last_seen_at?: string
          room_id: string
          user_id: string
        }
        Update: {
          display_name?: string
          id?: string
          joined_at?: string
          last_seen_at?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_room_members_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "study_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      study_room_messages: {
        Row: {
          body: string
          created_at: string
          display_name: string
          id: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          display_name?: string
          id?: string
          room_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          display_name?: string
          id?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_room_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "study_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      study_room_mic_requests: {
        Row: {
          connection_id: string | null
          live_until: string | null
          room_id: string
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connection_id?: string | null
          live_until?: string | null
          room_id: string
          state: string
          user_id: string
        }
        Update: {
          connection_id?: string | null
          live_until?: string | null
          room_id?: string
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_room_mic_requests_room_id_user_id_fkey"
            columns: ["room_id", "user_id"]
            isOneToOne: true
            referencedRelation: "study_room_members"
            referencedColumns: ["room_id", "user_id"]
          },
        ]
      }
      study_rooms: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          is_public: boolean
          name: string
          owner_id: string
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_public?: boolean
          name: string
          owner_id: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_public?: boolean
          name?: string
          owner_id?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      study_sessions: {
        Row: {
          created_at: string
          duration_seconds: number
          flight_credit_id: string | null
          id: string
          mission: string
          mission_completed: boolean
          points: number
          study_periods: unknown
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number
          flight_credit_id?: string | null
          id?: string
          mission: string
          mission_completed?: boolean
          points?: number
          study_periods?: unknown
          subject: string
          user_id: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number
          flight_credit_id?: string | null
          id?: string
          mission?: string
          mission_completed?: boolean
          points?: number
          study_periods?: unknown
          subject?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_sessions_flight_credit_id_fkey"
            columns: ["flight_credit_id"]
            isOneToOne: true
            referencedRelation: "study_flight_study_credits"
            referencedColumns: ["session_id"]
          },
        ]
      }
      study_timer_focus: {
        Row: {
          end_reason: string
          periods: unknown
          session_id: string
        }
        ComputedFields: never
        Insert: {
          end_reason?: string
          periods: unknown
          session_id: string
        }
        Update: {
          end_reason?: string
          periods?: unknown
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_timer_focus_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "study_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      study_timer_leases: {
        Row: {
          expires_at: string
          focus_periods: unknown
          last_checkpoint_at: string | null
          mission_completed: boolean
          started_at: string
          timer_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          focus_periods?: unknown
          last_checkpoint_at?: string | null
          mission_completed?: boolean
          started_at: string
          timer_id: string
          user_id: string
        }
        Update: {
          expires_at?: string
          focus_periods?: unknown
          last_checkpoint_at?: string | null
          mission_completed?: boolean
          started_at?: string
          timer_id?: string
          user_id?: string
        }
        Relationships: []
      }
      study_timer_telegram_stops: {
        Row: {
          due_at: string
          id: number
          next_attempt_at: string | null
          reason: string
          resolved_at: string | null
          run_started_at: string
          telegram_message_id: number | null
          timer_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          due_at: string
          id?: never
          next_attempt_at?: string | null
          reason: string
          resolved_at?: string | null
          run_started_at: string
          telegram_message_id?: number | null
          timer_id: string
          user_id: string
        }
        Update: {
          due_at?: string
          id?: never
          next_attempt_at?: string | null
          reason?: string
          resolved_at?: string | null
          run_started_at?: string
          telegram_message_id?: number | null
          timer_id?: string
          user_id?: string
        }
        Relationships: []
      }
      subject_file_text: {
        Row: {
          chapter: string
          char_count: number
          file_name: string
          id: string
          subject: string
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chapter?: string
          char_count?: number
          file_name: string
          id?: string
          subject: string
          text?: string
          updated_at?: string
        }
        Update: {
          chapter?: string
          char_count?: number
          file_name?: string
          id?: string
          subject?: string
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string | null
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          status: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          status?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id?: string
          paddle_subscription_id?: string
          price_id?: string
          product_id?: string
          status?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      summaries: {
        Row: {
          approved: boolean
          created_at: string
          description: string | null
          file_path: string
          file_size: number
          id: string
          mime_type: string | null
          name: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          description?: string | null
          file_path: string
          file_size?: number
          id?: string
          mime_type?: string | null
          name: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          description?: string | null
          file_path?: string
          file_size?: number
          id?: string
          mime_type?: string | null
          name?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      summary_likes: {
        Row: {
          created_at: string
          id: string
          summary_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          summary_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          summary_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "summary_likes_summary_id_fkey"
            columns: ["summary_id"]
            isOneToOne: false
            referencedRelation: "summaries"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_mcq_pending_changes: {
        Row: {
          action: string
          created_at: string
          id: string
          new_question: Json | null
          question_index: number | null
          requested_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          teacher_id: string
          topic_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          new_question?: Json | null
          question_index?: number | null
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          teacher_id: string
          topic_key: string
          updated_at?: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          new_question?: Json | null
          question_index?: number | null
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          teacher_id?: string
          topic_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      teacher_topic_mcqs: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          questions: NonNullable<Json>
          teacher_id: string
          title: string
          topic_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          questions: NonNullable<Json>
          teacher_id: string
          title?: string
          topic_key: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          questions?: NonNullable<Json>
          teacher_id?: string
          title?: string
          topic_key?: string
        }
        Relationships: []
      }
      teacher_topic_videos: {
        Row: {
          approved: boolean
          created_at: string
          created_by: string | null
          id: string
          notes_parts: NonNullable<Json>
          teacher_id: string
          title: string | null
          topic_key: string
          transcript: string | null
          updated_at: string
          video_id: string | null
          youtube_url: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          notes_parts?: NonNullable<Json>
          teacher_id: string
          title?: string | null
          topic_key: string
          transcript?: string | null
          updated_at?: string
          video_id?: string | null
          youtube_url: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          notes_parts?: NonNullable<Json>
          teacher_id?: string
          title?: string | null
          topic_key?: string
          transcript?: string | null
          updated_at?: string
          video_id?: string | null
          youtube_url?: string
        }
        Relationships: []
      }
      telegram_bot_users: {
        Row: {
          first_seen_at: string
          first_start_at: string | null
          last_seen_at: string
          last_start_at: string | null
          notice_decided_at: string | null
          notices_enabled: boolean
          telegram_id: number
          username: string | null
        }
        ComputedFields: never
        Insert: {
          first_seen_at?: string
          first_start_at?: string | null
          last_seen_at?: string
          last_start_at?: string | null
          notice_decided_at?: string | null
          notices_enabled?: boolean
          telegram_id: number
          username?: string | null
        }
        Update: {
          first_seen_at?: string
          first_start_at?: string | null
          last_seen_at?: string
          last_start_at?: string | null
          notice_decided_at?: string | null
          notices_enabled?: boolean
          telegram_id?: number
          username?: string | null
        }
        Relationships: []
      }
      telegram_daily_quiz_days: {
        Row: {
          announcement_message_id: number | null
          announcement_state: string
          channel_id: string
          day: string
          duration_minutes: number
          options: NonNullable<Json>
          poll_id: string | null
          poll_message_id: number | null
          poll_state: string
          round_slug: string | null
          tie_count: number | null
          voter_count: number | null
          votes: Json | null
          winner_key: string | null
        }
        ComputedFields: never
        Insert: {
          announcement_message_id?: number | null
          announcement_state?: string
          channel_id: string
          day: string
          duration_minutes: number
          options: NonNullable<Json>
          poll_id?: string | null
          poll_message_id?: number | null
          poll_state: string
          round_slug?: string | null
          tie_count?: number | null
          voter_count?: number | null
          votes?: Json | null
          winner_key?: string | null
        }
        Update: {
          announcement_message_id?: number | null
          announcement_state?: string
          channel_id?: string
          day?: string
          duration_minutes?: number
          options?: NonNullable<Json>
          poll_id?: string | null
          poll_message_id?: number | null
          poll_state?: string
          round_slug?: string | null
          tie_count?: number | null
          voter_count?: number | null
          votes?: Json | null
          winner_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_daily_quiz_days_round_slug_fkey"
            columns: ["round_slug"]
            isOneToOne: false
            referencedRelation: "telegram_quiz_rounds"
            referencedColumns: ["slug"]
          },
        ]
      }
      telegram_daily_quiz_packs: {
        Row: {
          enabled: boolean
          key: string
          label: string
          questions: NonNullable<Json>
          title: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          key: string
          label: string
          questions: NonNullable<Json>
          title: string
        }
        Update: {
          enabled?: boolean
          key?: string
          label?: string
          questions?: NonNullable<Json>
          title?: string
        }
        Relationships: []
      }
      telegram_daily_quiz_settings: {
        Row: {
          duration_minutes: number
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          duration_minutes?: number
          singleton?: boolean
        }
        Update: {
          duration_minutes?: number
          singleton?: boolean
        }
        Relationships: []
      }
      telegram_inline_acquisitions: {
        Row: {
          item_id: string
          item_kind: string
          opened_at: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          item_id: string
          item_kind: string
          opened_at?: string
          telegram_id: number
        }
        Update: {
          item_id?: string
          item_kind?: string
          opened_at?: string
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "telegram_inline_acquisitions_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: true
            referencedRelation: "telegram_bot_users"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      telegram_notifications_sent: {
        Row: {
          id: string
          message_id: number | null
          notification_key: string
          sent_at: string
          telegram_user_id: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          message_id?: number | null
          notification_key: string
          sent_at?: string
          telegram_user_id: number
        }
        Update: {
          id?: string
          message_id?: number | null
          notification_key?: string
          sent_at?: string
          telegram_user_id?: number
        }
        Relationships: []
      }
      telegram_quiz_attempt_identities: {
        Row: {
          attempt_id: string
          captured_at: string
          display_name: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          captured_at?: string
          display_name?: string | null
          username?: string | null
        }
        Update: {
          attempt_id?: string
          captured_at?: string
          display_name?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_quiz_attempt_identities_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "telegram_quiz_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_quiz_attempts: {
        Row: {
          alias: string
          answers: NonNullable<Json>
          correct_count: number
          elapsed_ms: number | null
          finished_at: string | null
          id: string
          quiz_language: string | null
          round_id: string
          shuffled: NonNullable<Json>
          started_at: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          alias?: string
          answers?: NonNullable<Json>
          correct_count?: number
          elapsed_ms?: number | null
          finished_at?: string | null
          id?: string
          quiz_language?: string | null
          round_id: string
          shuffled: NonNullable<Json>
          started_at?: string
          telegram_id: number
        }
        Update: {
          alias?: string
          answers?: NonNullable<Json>
          correct_count?: number
          elapsed_ms?: number | null
          finished_at?: string | null
          id?: string
          quiz_language?: string | null
          round_id?: string
          shuffled?: NonNullable<Json>
          started_at?: string
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "telegram_quiz_attempts_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "telegram_quiz_rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_quiz_rounds: {
        Row: {
          attempt_seconds: number
          closes_at: string | null
          english_questions: Json | null
          has_english: boolean | null
          id: string
          opens_at: string | null
          question_count: number
          questions: NonNullable<Json>
          slug: string
          status: string
          test_only: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          attempt_seconds?: number
          closes_at?: string | null
          english_questions?: Json | null
          has_english?: never
          id?: string
          opens_at?: string | null
          question_count?: number
          questions: NonNullable<Json>
          slug: string
          status?: string
          test_only?: boolean
          title: string
        }
        Update: {
          attempt_seconds?: number
          closes_at?: string | null
          english_questions?: Json | null
          has_english?: never
          id?: string
          opens_at?: string | null
          question_count?: number
          questions?: NonNullable<Json>
          slug?: string
          status?: string
          test_only?: boolean
          title?: string
        }
        Relationships: []
      }
      telegram_quiz_tester: {
        Row: {
          bound_at: string
          singleton: boolean
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          bound_at?: string
          singleton?: boolean
          telegram_id: number
        }
        Update: {
          bound_at?: string
          singleton?: boolean
          telegram_id?: number
        }
        Relationships: []
      }
      telegram_study_preferences: {
        Row: {
          break_minutes: number | null
          public_name_opt_in: boolean
          stage: string
          study_minutes: number | null
          subject: string | null
          telegram_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          break_minutes?: number | null
          public_name_opt_in?: boolean
          stage?: string
          study_minutes?: number | null
          subject?: string | null
          telegram_id: number
          updated_at?: string
        }
        Update: {
          break_minutes?: number | null
          public_name_opt_in?: boolean
          stage?: string
          study_minutes?: number | null
          subject?: string | null
          telegram_id?: number
          updated_at?: string
        }
        Relationships: []
      }
      telegram_study_sessions: {
        Row: {
          break_minutes: number
          break_notice_claimed_at: string | null
          ended_at: string | null
          focus_notice_claimed_at: string | null
          id: string
          planned_break_end_at: string
          planned_focus_end_at: string
          started_at: string
          study_minutes: number
          subject: string
          telegram_display_name: string
          telegram_id: number
          website_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          break_minutes: number
          break_notice_claimed_at?: string | null
          ended_at?: string | null
          focus_notice_claimed_at?: string | null
          id?: string
          planned_break_end_at: string
          planned_focus_end_at: string
          started_at: string
          study_minutes: number
          subject: string
          telegram_display_name: string
          telegram_id: number
          website_user_id?: string | null
        }
        Update: {
          break_minutes?: number
          break_notice_claimed_at?: string | null
          ended_at?: string | null
          focus_notice_claimed_at?: string | null
          id?: string
          planned_break_end_at?: string
          planned_focus_end_at?: string
          started_at?: string
          study_minutes?: number
          subject?: string
          telegram_display_name?: string
          telegram_id?: number
          website_user_id?: string | null
        }
        Relationships: []
      }
      telegram_study_updates: {
        Row: {
          created_at: string
          telegram_id: number
          update_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          telegram_id: number
          update_id: number
        }
        Update: {
          created_at?: string
          telegram_id?: number
          update_id?: number
        }
        Relationships: []
      }
      telegram_summary_delivery: {
        Row: {
          baghdad_day: string
          created_at: string
          state: string
          summary_id: string
          telegram_message_id: number | null
        }
        ComputedFields: never
        Insert: {
          baghdad_day: string
          created_at?: string
          state?: string
          summary_id: string
          telegram_message_id?: number | null
        }
        Update: {
          baghdad_day?: string
          created_at?: string
          state?: string
          summary_id?: string
          telegram_message_id?: number | null
        }
        Relationships: []
      }
      telegram_summary_queue: {
        Row: {
          enqueued_at: string
          lead: string
          summary_id: string
        }
        ComputedFields: never
        Insert: {
          enqueued_at?: string
          lead: string
          summary_id: string
        }
        Update: {
          enqueued_at?: string
          lead?: string
          summary_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_summary_queue_summary_id_fkey"
            columns: ["summary_id"]
            isOneToOne: true
            referencedRelation: "summaries"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_third_files: {
        Row: {
          created_at: string
          file_size: number | null
          id: string
          published: boolean
          source_url: string | null
          subject: string
          telegram_file_id: string
          telegram_file_unique_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_size?: number | null
          id?: string
          published?: boolean
          source_url?: string | null
          subject: string
          telegram_file_id: string
          telegram_file_unique_id: string
          title: string
        }
        Update: {
          created_at?: string
          file_size?: number | null
          id?: string
          published?: boolean
          source_url?: string | null
          subject?: string
          telegram_file_id?: string
          telegram_file_unique_id?: string
          title?: string
        }
        Relationships: []
      }
      telegram_third_import_state: {
        Row: {
          expires_at: string
          singleton: boolean
          subject: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          singleton?: boolean
          subject: string
        }
        Update: {
          expires_at?: string
          singleton?: boolean
          subject?: string
        }
        Relationships: []
      }
      telegram_verifications: {
        Row: {
          connected_at: string | null
          connection_source: string | null
          created_at: string
          last_checked_at: string | null
          last_error: string | null
          telegram_user_id: number | null
          telegram_username: string | null
          token: string
          token_expires_at: string | null
          token_used_at: string | null
          updated_at: string
          user_id: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          connected_at?: string | null
          connection_source?: string | null
          created_at?: string
          last_checked_at?: string | null
          last_error?: string | null
          telegram_user_id?: number | null
          telegram_username?: string | null
          token: string
          token_expires_at?: string | null
          token_used_at?: string | null
          updated_at?: string
          user_id: string
          verified?: boolean
        }
        Update: {
          connected_at?: string | null
          connection_source?: string | null
          created_at?: string
          last_checked_at?: string | null
          last_error?: string | null
          telegram_user_id?: number | null
          telegram_username?: string | null
          token?: string
          token_expires_at?: string | null
          token_used_at?: string | null
          updated_at?: string
          user_id?: string
          verified?: boolean
        }
        Relationships: []
      }
      telegram_weekly_plans: {
        Row: {
          draft: NonNullable<Json>
          revision: number
          saved: NonNullable<Json>
          saved_at: string | null
          telegram_id: number
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          draft?: NonNullable<Json>
          revision?: number
          saved?: NonNullable<Json>
          saved_at?: string | null
          telegram_id: number
          updated_at?: string
          week_start: string
        }
        Update: {
          draft?: NonNullable<Json>
          revision?: number
          saved?: NonNullable<Json>
          saved_at?: string | null
          telegram_id?: number
          updated_at?: string
          week_start?: string
        }
        Relationships: []
      }
      topic_practice_attempts: {
        Row: {
          category_key: string
          chapter: string
          correct: boolean
          created_at: string
          id: string
          question_key: string
          question_text: string | null
          source: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_key: string
          chapter: string
          correct: boolean
          created_at?: string
          id?: string
          question_key: string
          question_text?: string | null
          source: string
          subject: string
          user_id: string
        }
        Update: {
          category_key?: string
          chapter?: string
          correct?: boolean
          created_at?: string
          id?: string
          question_key?: string
          question_text?: string | null
          source?: string
          subject?: string
          user_id?: string
        }
        Relationships: []
      }
      trip_journeys: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: NonNullable<Json>
          id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_events: {
        Row: {
          created_at: string
          event_name: string
          id: string
          props: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_name: string
          id?: string
          props?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          event_name?: string
          id?: string
          props?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      user_feature_unlocks: {
        Row: {
          celebrated: boolean
          feature_key: string
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          celebrated?: boolean
          feature_key: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          celebrated?: boolean
          feature_key?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_feature_unlocks_feature_key_fkey"
            columns: ["feature_key"]
            isOneToOne: false
            referencedRelation: "feature_unlocks"
            referencedColumns: ["feature_key"]
          },
        ]
      }
      user_points: {
        Row: {
          created_at: string
          id: string
          points: number
          ref_id: string | null
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          points: number
          ref_id?: string | null
          source: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          points?: number
          ref_id?: string | null
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      user_progress: {
        Row: {
          created_at: string
          current_streak: number
          last_active_date: string | null
          lifetime_points: number
          longest_streak: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_streak?: number
          last_active_date?: string | null
          lifetime_points?: number
          longest_streak?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_streak?: number
          last_active_date?: string | null
          lifetime_points?: number
          longest_streak?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_streak_limit_exceptions: {
        Row: {
          max_days: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          max_days: number
          user_id: string
        }
        Update: {
          max_days?: number
          user_id?: string
        }
        Relationships: []
      }
      username_request_telegram_deliveries: {
        Row: {
          claimed_at: string | null
          next_attempt_at: string
          queued_at: string
          request_id: string
          sent_at: string | null
          state: string
          telegram_message_id: number | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          next_attempt_at?: string
          queued_at?: string
          request_id: string
          sent_at?: string | null
          state?: string
          telegram_message_id?: number | null
        }
        Update: {
          claimed_at?: string | null
          next_attempt_at?: string
          queued_at?: string
          request_id?: string
          sent_at?: string | null
          state?: string
          telegram_message_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "username_request_telegram_deliveries_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "username_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      username_requests: {
        Row: {
          created_at: string
          current_name: string | null
          id: string
          requested_name: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_name?: string | null
          id?: string
          requested_name: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_name?: string | null
          id?: string
          requested_name?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      video_notes_cache: {
        Row: {
          cache_key: string
          created_at: string
          notes: string
          parts: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_at?: string
          notes: string
          parts?: NonNullable<Json>
        }
        Update: {
          cache_key?: string
          created_at?: string
          notes?: string
          parts?: NonNullable<Json>
        }
        Relationships: []
      }
      weekly_learning_profiles: {
        Row: {
          chapter_key: string
          chapter_number: number
          created_at: string
          id: string
          iso_week: string
          plan_tasks: NonNullable<Json>
          subject: string
          topic_ar: string
          topic_en: string
          topic_key: string
          updated_at: string
          user_id: string
          weak_areas: NonNullable<Json>
          weakness_text: string
        }
        ComputedFields: never
        Insert: {
          chapter_key: string
          chapter_number: number
          created_at?: string
          id?: string
          iso_week: string
          plan_tasks?: NonNullable<Json>
          subject: string
          topic_ar: string
          topic_en: string
          topic_key: string
          updated_at?: string
          user_id: string
          weak_areas?: NonNullable<Json>
          weakness_text: string
        }
        Update: {
          chapter_key?: string
          chapter_number?: number
          created_at?: string
          id?: string
          iso_week?: string
          plan_tasks?: NonNullable<Json>
          subject?: string
          topic_ar?: string
          topic_en?: string
          topic_key?: string
          updated_at?: string
          user_id?: string
          weak_areas?: NonNullable<Json>
          weakness_text?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _ahmed_nadawi_admin_contest_step: {
        Args: {
          _accept?: boolean
          _answer?: string
          _id: string
          _index?: number
        }
        Returns: Json
      }
      _ahmed_nadawi_contest_step: {
        Args: {
          _accept?: boolean
          _answer?: string
          _id: string
          _index?: number
        }
        Returns: Json
      }
      _ahmed_question_seconds: { Args: { item: Json }; Returns: number }
      _channel_battle_payload: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["channel_battles"]["Row"],
            Database["public"]["Tables"]["channel_battles"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      _combined_study_report_rows: {
        Args: { _window_end: string }
        Returns: {
          identity_key: string
          overlap_seconds: number
          subjects: string[]
          telegram_seconds: number
          total_seconds: number
          website_seconds: number
        }[]
      }
      _nadawi_admin_contest_step: {
        Args: {
          _accept?: boolean
          _answer?: string
          _id: string
          _index?: number
        }
        Returns: Json
      }
      _nadawi_contest_step: {
        Args: {
          _accept?: boolean
          _answer?: string
          _id: string
          _index?: number
        }
        Returns: Json
      }
      _noura_contest_attempt_state: {
        Args: {
          attempt: Omit<
            Database["public"]["Tables"]["noura_contest_attempts"]["Row"],
            Database["public"]["Tables"]["noura_contest_attempts"]["ComputedFields"]
          >
          current_time_at_server: string
        }
        Returns: Json
      }
      _noura_contest_current_question: {
        Args: {
          attempt: Omit<
            Database["public"]["Tables"]["noura_contest_attempts"]["Row"],
            Database["public"]["Tables"]["noura_contest_attempts"]["ComputedFields"]
          >
          server_time: string
        }
        Returns: {
          question_deadline_at: string
          question_index: number
        }[]
      }
      _noura_contest_round: {
        Args: Record<PropertyKey, never>
        Returns: {
          closes_at: string
          question_set: number
        }[]
      }
      _royale_bank: {
        Args: { _chapter: number; _language: string; _subject: string }
        Returns: Json
      }
      _royale_finalize: { Args: { _slot: string }; Returns: string }
      _royale_slot: { Args: { _at: string }; Returns: string }
      _royale_study_member: { Args: { _user: string }; Returns: boolean }
      activate_student_premium_plan: {
        Args: {
          _amount_iqd: number
          _payment_reference: string
          _plan: string
          _user_id: string
        }
        Returns: Json
      }
      adjust_parent_student_score: {
        Args: { _delta: number; _link_id: string; _student_user_id: string }
        Returns: number
      }
      admin_analytics_dropoff: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_analytics_engagement: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_analytics_features: {
        Args: { _days?: number }
        Returns: {
          feature: string
          users: number
          uses: number
        }[]
      }
      admin_analytics_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_analytics_search_users: {
        Args: { _q: string }
        Returns: {
          display_name: string
          email: string
          last_seen: string
          points: number
          signed_up: string
          source: string
          user_id: string
        }[]
      }
      admin_analytics_signups: {
        Args: { _days?: number }
        Returns: {
          day: string
          direct: number
          instagram: number
          other: number
          referral: number
          telegram: number
          total: number
        }[]
      }
      admin_analytics_sources: {
        Args: Record<PropertyKey, never>
        Returns: {
          source: string
          users: number
        }[]
      }
      admin_analytics_user_timeline: {
        Args: { _limit?: number; _user_id: string }
        Returns: {
          at: string
          detail: string
          kind: string
          label: string
        }[]
      }
      admin_common_mistakes: { Args: { _limit?: number }; Returns: Json }
      admin_grant_points: {
        Args: { _points: number; _reason?: string; _user_id: string }
        Returns: Json
      }
      admin_noura_contest_participants: {
        Args: { _offset?: number; _search?: string }
        Returns: Json
      }
      admin_points_overview: { Args: { _limit?: number }; Returns: Json }
      admin_points_user_detail: {
        Args: { _limit?: number; _user_id: string }
        Returns: Json
      }
      admin_premium_coupons: {
        Args: {
          _action: string
          _active?: boolean
          _amount?: number
          _code?: string
          _id?: string
          _unit?: string
        }
        Returns: Json
      }
      answer_mcq_bank: {
        Args: { _choice_index: number; _question_id: string }
        Returns: Json
      }
      answer_noura_contest: {
        Args: { _attempt_id: string; _choice: number; _question_index: number }
        Returns: Json
      }
      answer_paper_review: {
        Args: { _choice: number; _request_id: string; _user_id: string }
        Returns: Json
      }
      answer_race_question: {
        Args: {
          _attempt_id: string
          _chapter: number
          _choice: string
          _language: string
          _question: string
          _question_id: string
          _subject: string
        }
        Returns: Json
      }
      assert_study_account_grounded: {
        Args: { _user_id: string }
        Returns: undefined
      }
      assert_tamayzak_course_available: {
        Args: { p_subject: string; p_user: string }
        Returns: undefined
      }
      award_points: {
        Args: { _action_type: string; _metadata?: Json }
        Returns: Json
      }
      award_points_safe: {
        Args: { _points: number; _ref_id?: string; _source: string }
        Returns: string
      }
      can_take_study_room_ownership: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_use_premium_tools: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      cancel_study_challenge: {
        Args: { _challenge_id: string }
        Returns: undefined
      }
      capture_session_daily_ranks: { Args: { _at: string }; Returns: boolean }
      character_unlock_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      check_edge_rate_limit: {
        Args: {
          _feature: string
          _key: string
          _max_requests?: number
          _window_seconds?: number
        }
        Returns: boolean
      }
      check_rate_limit: {
        Args: {
          _feature: string
          _max_requests?: number
          _window_seconds?: number
        }
        Returns: boolean
      }
      checkpoint_study_timer:
        | {
            Args: {
              _elapsed_seconds: number
              _focus_periods: unknown
              _is_running: boolean
              _mission: string
              _mission_completed: boolean
              _sampled_at: string
              _subject: string
              _timer_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              _elapsed_seconds: number
              _focus_periods: unknown
              _is_running: boolean
              _mission: string
              _mission_completed: boolean
              _notice_end: string
              _notice_reason: string
              _notice_start: string
              _sampled_at: string
              _subject: string
              _timer_id: string
            }
            Returns: Json
          }
      christmas_streak_gifts_2026: { Args: { _open?: string }; Returns: Json }
      claim_channel_battle: { Args: { _id: string }; Returns: Json }
      claim_code_market_dm_batch: {
        Args: { _campaign: string }
        Returns: {
          telegram_id: number
        }[]
      }
      claim_custom_course_reminders: {
        Args: { _at?: string }
        Returns: {
          delivery_id: string
          exams: Json
          telegram_id: number
        }[]
      }
      claim_daily_feature: { Args: { _feature: string }; Returns: boolean }
      claim_daily_feature_limit: {
        Args: { _feature: string; _limit?: number }
        Returns: boolean
      }
      claim_english_reading_access: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      claim_inactive_push_recipients_stage: {
        Args: { _batch_id: string; _limit?: number; _stage: string }
        Returns: {
          user_id: string
        }[]
      }
      claim_mutamayiz_message: { Args: { p_user: string }; Returns: boolean }
      claim_scheduled_study_reminders: {
        Args: { _batch_id: string; _limit?: number }
        Returns: {
          due_count: number
          reminder_type: string
          study_seconds: number
          user_id: string
        }[]
      }
      claim_study_timer_telegram_stops: {
        Args: Record<PropertyKey, never>
        Returns: {
          claimed_at: string
          id: number
          reason: string
          telegram_id: number
        }[]
      }
      claim_study_today_push: {
        Args: { _batch_id: string; _limit?: number }
        Returns: {
          user_id: string
        }[]
      }
      claim_telegram_daily_summary: {
        Args: { _first_only?: boolean }
        Returns: {
          baghdad_day: string
          lead: string
          subject: string
          summary_id: string
          title: string
        }[]
      }
      claim_telegram_study_notices: {
        Args: { _limit?: number }
        Returns: {
          break_minutes: number
          kind: string
          study_minutes: number
          subject: string
          telegram_id: number
        }[]
      }
      claim_username_request_telegram: {
        Args: Record<PropertyKey, never>
        Returns: {
          claimed_at: string
          current_name: string
          request_id: string
          requested_name: string
          telegram_id: number
        }[]
      }
      cleanup_inactive_study_room_members: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      close_channel_battle: {
        Args: { _id: string; _started?: boolean }
        Returns: Json
      }
      community_chat_reaction_summary: {
        Args: { _post_id: string }
        Returns: {
          dislike_count: number
          like_count: number
          viewer_reaction: string
        }[]
      }
      complete_course_pack: { Args: { p_pack_id: string }; Returns: string }
      coupon_access_end: {
        Args: { _amount: number; _start: string; _unit: string }
        Returns: string
      }
      create_all_or_nothing_challenge: {
        Args: {
          _duration_days: number
          _duration_hours: number
          _invitee_ids: string[]
          _title: string
          _wager_points: number
        }
        Returns: string
      }
      create_channel_battle: {
        Args: {
          _chapter: number
          _id: string
          _language: string
          _question_count: number
          _subject: string
        }
        Returns: Json
      }
      create_community_code_listing: {
        Args: {
          _body: string
          _id: string
          _price_iqd?: number
          _telegram_username: string
        }
        Returns: string
      }
      create_joined_study_room: {
        Args: {
          _code: string
          _display_name: string
          _is_public: boolean
          _name: string
          _subject: string
        }
        Returns: Json
      }
      create_literature_codes: {
        Args: {
          code_label?: string
          expiry?: string
          quantity?: number
          use_limit?: number
        }
        Returns: Json
      }
      create_study_challenge: {
        Args: { _duration_days: number; _invitee_ids: string[]; _title: string }
        Returns: string
      }
      create_study_challenge_v2: {
        Args: {
          _challenge_type?: string
          _duration_days: number
          _invitee_ids: string[]
          _title: string
        }
        Returns: string
      }
      create_study_challenge_v3: {
        Args: {
          _challenge_type?: string
          _duration_days: number
          _invitee_ids: string[]
          _title: string
          _wager_points?: number
        }
        Returns: string
      }
      create_study_royale: {
        Args: {
          _chapter: number
          _invitees: string[]
          _language: string
          _questions: Json
          _subject: string
        }
        Returns: string
      }
      daily_ministerial_solved_count: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      discard_study_timer: { Args: { _timer_id: string }; Returns: undefined }
      dismiss_study_room_encouragements: {
        Args: { _room: string; _through: string }
        Returns: undefined
      }
      draw_christmas_gift_2026: {
        Args: { _user_id: string }
        Returns: {
          reward: string
          variant: number
        }[]
      }
      eidiytak_room_bonus_segment: {
        Args: {
          _membership: unknown
          _observed_at: string
          _previous_at: string
          _previous_running: boolean
          _previous_timer: string
          _running: boolean
          _seed_lease: boolean
          _started_at: string
        }
        Returns: unknown
      }
      encourage_study_room_member: {
        Args: { _recipient: string; _room: string }
        Returns: undefined
      }
      ensure_tamayzak_public_challenges: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      feature_usage_today: { Args: { _feature: string }; Returns: number }
      finalize_due_study_timer: {
        Args: { _at: string; _user_id: string }
        Returns: undefined
      }
      finalize_due_study_timers: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      finalize_eidiytak: { Args: Record<PropertyKey, never>; Returns: Json }
      finish_study_timer: {
        Args: {
          _duration_seconds: number
          _mission: string
          _mission_completed: boolean
          _periods: unknown
          _subject: string
          _timer_id: string
        }
        Returns: Json
      }
      french_flashcard_access: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_ahmed_nadawi_admin_test_state: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_ahmed_nadawi_contest_leaderboard: {
        Args: { _curriculum: string }
        Returns: {
          display_name: string
          elapsed_ms: number
          is_me: boolean
          rank: number
          score: number
        }[]
      }
      get_ahmed_nadawi_contest_mistakes: {
        Args: { _admin_test?: boolean }
        Returns: Json
      }
      get_ahmed_nadawi_contest_state: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_battle_channel_config: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_channel_battle: {
        Args: { _heartbeat?: boolean; _id: string }
        Returns: Json
      }
      get_combined_study_report_private: {
        Args: { _window_end: string }
        Returns: Json
      }
      get_combined_study_report_summary: {
        Args: { _window_end: string }
        Returns: Json
      }
      get_due_mcq_bank_reviews: {
        Args: Record<PropertyKey, never>
        Returns: {
          question_id: string
        }[]
      }
      get_eidiytak: { Args: { _include_board?: boolean }; Returns: Json }
      get_exam_answer_path: { Args: { _exam_id: string }; Returns: string }
      get_excellence_league: { Args: Record<PropertyKey, never>; Returns: Json }
      get_home_dashboard_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_literature_mcq_set: { Args: { set_id: string }; Returns: Json }
      get_my_referral_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_my_study_challenges: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_nadawi_admin_test_state: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_nadawi_contest_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          elapsed_ms: number
          is_me: boolean
          rank: number
          score: number
        }[]
      }
      get_nadawi_contest_mistakes: {
        Args: { _admin_test?: boolean }
        Returns: Json
      }
      get_nadawi_contest_state: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_noura_contest_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          curriculum: string
          display_name: string
          elapsed_ms: number
          is_me: boolean
          place: number
          score: number
        }[]
      }
      get_noura_contest_state: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_session_daily_ranks: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_year_recap_2026: { Args: Record<PropertyKey, never>; Returns: Json }
      has_active_premium: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      has_full_access_promo: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_literature_access: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      heartbeat_study_timer: {
        Args: {
          _elapsed_seconds: number
          _is_running: boolean
          _mission: string
          _subject: string
          _timer_id: string
        }
        Returns: boolean
      }
      house_cup: { Args: { _action?: string }; Returns: Json }
      increment_site_visits: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      invite_friends_to_study_challenge: {
        Args: { _challenge_id: string; _invitee_ids: string[] }
        Returns: string[]
      }
      is_banned_from_room: { Args: { _room: string }; Returns: boolean }
      is_course_enrolled: { Args: { _course: string }; Returns: boolean }
      is_course_student: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_course_teacher: { Args: { _course: string }; Returns: boolean }
      is_french_flashcard_owner: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_french_flashcard_staff: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_literature_supervisor: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_study_room_member: { Args: { _room: string }; Returns: boolean }
      is_study_room_owner: { Args: { _room: string }; Returns: boolean }
      join_eidiytak: { Args: Record<PropertyKey, never>; Returns: Json }
      join_excellence_league: {
        Args: { _school_id: number }
        Returns: undefined
      }
      leave_all_or_nothing_challenge: {
        Args: { _challenge_id: string }
        Returns: undefined
      }
      list_community_chat_comments: {
        Args: { _before_at?: string; _before_id?: string; _post_id: string }
        Returns: {
          author_id: string
          author_name: string
          body: string
          created_at: string
          id: string
        }[]
      }
      list_community_chat_posts: {
        Args: { _before_at?: string; _before_id?: string }
        Returns: {
          author_id: string
          author_name: string
          body: string
          comment_count: number
          created_at: string
          id: string
        }[]
      }
      list_community_chat_posts_v2: {
        Args: { _before_at?: string; _before_id?: string }
        Returns: {
          author_id: string
          author_name: string
          body: string
          comment_count: number
          created_at: string
          dislike_count: number
          id: string
          like_count: number
          photo_paths: string[]
          viewer_reaction: string
        }[]
      }
      list_community_code_listings: {
        Args: { _before_at?: string; _before_id?: string }
        Returns: {
          author_id: string
          author_name: string
          body: string
          contact_available: boolean
          created_at: string
          id: string
          price_iqd: number
          sold_at: string
          telegram_username: string
        }[]
      }
      list_literature_mcq_sets: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      list_subject_chapters: {
        Args: { _subject: string }
        Returns: {
          chapter: string
          has_files: boolean
        }[]
      }
      literature_course_access: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      manage_community_code_listing: {
        Args: { _action: string; _id: string }
        Returns: boolean
      }
      manage_excellence_league: {
        Args: { _action: string; _request_user?: string }
        Returns: undefined
      }
      manage_french_flashcard_staff: {
        Args: { action?: string; staff_email?: string }
        Returns: {
          created_at: string
          email: string
        }[]
        SetofOptions: {
          from: "*"
          to: "french_flashcard_staff"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      mutamayiz_is_paused: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      my_poll_vote: {
        Args: { _guest_key?: string; _poll_id: string }
        Returns: string
      }
      my_referral_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      paper_review_catalog: {
        Args: {
          _chapter: string
          _exercise_id: string
          _language: string
          _subject: string
        }
        Returns: Json
      }
      paper_review_exercise_for_review: {
        Args: { _exercise_id: string }
        Returns: Json
      }
      paper_review_status: {
        Args: { _premium: boolean; _user_id: string }
        Returns: Json
      }
      pause_due_study_flights_internal: {
        Args: { _uid: string }
        Returns: undefined
      }
      points_balance: { Args: Record<PropertyKey, never>; Returns: number }
      poll_vote_counts: {
        Args: { _poll_id: string }
        Returns: {
          option_id: string
          votes: number
        }[]
      }
      premium_access_status: { Args: Record<PropertyKey, never>; Returns: Json }
      public_student_profile: { Args: { _user_id: string }; Returns: Json }
      reconcile_eidiytak_room_bonus_membership: {
        Args: { _user_id: string }
        Returns: undefined
      }
      record_ministerial_solved: {
        Args: {
          _chapter: string
          _good: boolean
          _language: string
          _model_answer: string
          _question: string
          _question_key: string
          _student_answer?: string
          _subject: string
        }
        Returns: boolean
      }
      record_mistake: {
        Args: {
          _chapter?: string
          _choices?: Json
          _correct_answer?: string
          _explanation?: string
          _language?: string
          _question: string
          _ref_id?: string
          _source: string
          _subject?: string
          _user_answer?: string
        }
        Returns: string
      }
      record_study_timer_session: {
        Args: {
          _completed: boolean
          _end_reason: string
          _mission: string
          _periods: unknown
          _recorded_focus: boolean
          _saved_at: string
          _subject: string
          _timer: Omit<
            Database["public"]["Tables"]["study_timer_leases"]["Row"],
            Database["public"]["Tables"]["study_timer_leases"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      redeem_champagne_gown_code: {
        Args: { access_code: string }
        Returns: Json
      }
      redeem_character_code: { Args: { access_code: string }; Returns: Json }
      redeem_literature_code: { Args: { access_code: string }; Returns: Json }
      redeem_premium_promo: { Args: { _code: string }; Returns: Json }
      redeem_premium_with_points: {
        Args: { _environment?: string; _request_id?: string }
        Returns: Json
      }
      redeem_referral: { Args: { _code: string }; Returns: Json }
      redeem_space_crown_code: { Args: { access_code: string }; Returns: Json }
      redeem_telegram_connection_code: {
        Args: { _code: string; _telegram_id: number; _username: string }
        Returns: boolean
      }
      refresh_eidiytak_results: { Args: { _at: string }; Returns: undefined }
      refresh_excellence_league_cache: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refund_all_or_nothing_stake: {
        Args: { _challenge_id: string; _user_id: string }
        Returns: undefined
      }
      register_push_token: {
        Args: { _platform?: string; _token: string; _user_agent?: string }
        Returns: undefined
      }
      request_excellence_school: {
        Args: { _governorate: string; _name: string }
        Returns: undefined
      }
      reserve_all_or_nothing_stake: {
        Args: { _challenge_id: string; _points: number; _user_id: string }
        Returns: number
      }
      reserve_mutamayiz_credits: {
        Args: { p_micros: number; p_user: string }
        Returns: string
      }
      reserve_paper_review: {
        Args: {
          _image_digest: string
          _premium: boolean
          _request_id: string
          _user_id: string
        }
        Returns: Json
      }
      resolve_mistake: {
        Args: { _correct: boolean; _id: string }
        Returns: undefined
      }
      respond_study_challenge: {
        Args: { _accept: boolean; _challenge_id: string }
        Returns: undefined
      }
      revoke_literature_code: { Args: { code_id: string }; Returns: undefined }
      save_study_timer_session: {
        Args: {
          _duration_seconds: number
          _mission: string
          _mission_completed: boolean
          _periods: unknown
          _session_id: string
          _subject: string
        }
        Returns: string
      }
      search_science_sources: {
        Args: {
          curriculum_key: string
          question_text: string
          school_year: string
        }
        Returns: {
          academic_year: string
          book_edition: string | null
          book_title: string | null
          book_url: string | null
          chapter: string | null
          classification: string | null
          classification_url: string | null
          created_at: string
          created_by: string | null
          curriculum: string
          exams: NonNullable<Json>
          excerpt: string
          id: string
          pdf_page: number | null
          printed_page: number | null
          question: string
          search_vector: unknown
          subject: string
          verified: boolean
        }[]
        SetofOptions: {
          from: "*"
          to: "science_sources"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      session_royale_poll: { Args: { _vote?: Json }; Returns: Json }
      session_telegram_room_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      set_community_chat_reaction: {
        Args: { _post_id: string; _reaction: string }
        Returns: {
          dislike_count: number
          like_count: number
          viewer_reaction: string
        }[]
      }
      set_course_exam_mode: {
        Args: { p_curriculum?: string; p_mode: string }
        Returns: undefined
      }
      set_site_visits: { Args: { _count: number }; Returns: number }
      set_study_room_mic: {
        Args: {
          _action: string
          _connection?: string
          _requester?: string
          _room: string
        }
        Returns: undefined
      }
      settle_due_all_or_nothing_challenges: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      settle_mutamayiz_credits: {
        Args: { p_actual: number; p_id: string }
        Returns: undefined
      }
      settle_paper_review: {
        Args: {
          _lease_id: string
          _report: Json
          _request_id: string
          _user_id: string
        }
        Returns: boolean
      }
      signal_study_room_voice: {
        Args: {
          _attempt: string
          _connection: string
          _description: Json
          _room: string
          _target: string
        }
        Returns: undefined
      }
      start_ahmed_nadawi_admin_test: {
        Args: { _curriculum: string; _restart?: boolean }
        Returns: Json
      }
      start_ahmed_nadawi_contest: {
        Args: { _curriculum: string }
        Returns: Json
      }
      start_all_or_nothing_challenge: {
        Args: { _challenge_id: string }
        Returns: Json
      }
      start_nadawi_admin_test: { Args: { _restart?: boolean }; Returns: Json }
      start_nadawi_contest: { Args: Record<PropertyKey, never>; Returns: Json }
      start_noura_contest: {
        Args: {
          _curriculum: string
          _participant_name: string
          _telegram_username: string
        }
        Returns: Json
      }
      start_study_timer: { Args: { _timer_id: string }; Returns: string }
      study_account_has_flight: { Args: { _user_id: string }; Returns: boolean }
      study_account_room: { Args: { _user_id: string }; Returns: string }
      study_activity_state: { Args: { _timer_id?: string }; Returns: Json }
      study_challenge_saved_ranges: {
        Args: { _challenge_id: string }
        Returns: {
          studied: unknown
          user_id: string
        }[]
      }
      study_challenge_totals: {
        Args: { _challenge_id: string }
        Returns: {
          total_seconds: number
          user_id: string
        }[]
      }
      study_flight_inbox_internal: { Args: { _uid: string }; Returns: Json }
      study_flight_periods_internal: {
        Args: { _destination: string; _uid: string }
        Returns: unknown
      }
      study_flight_snapshot_internal: { Args: { _uid: string }; Returns: Json }
      study_flights_action: {
        Args: {
          _accept?: boolean
          _action: string
          _destination_id?: string
          _flight_id?: string
          _invitee_id?: string
        }
        Returns: Json
      }
      study_flights_action_v1: {
        Args: {
          _accept?: boolean
          _action: string
          _destination_id?: string
          _flight_id?: string
          _invitee_id?: string
        }
        Returns: Json
      }
      study_galaxy: {
        Args: { _expected_account: string; _item?: string; _plot?: number }
        Returns: Json
      }
      study_galaxy_shop: {
        Args: {
          _action?: string
          _expected_account: string
          _item?: string
          _revision?: number
          _slot?: number
          _target?: number
        }
        Returns: Json
      }
      study_galaxy_social: {
        Args: {
          _action: string
          _expected_account: string
          _target?: string
          _value?: string
        }
        Returns: Json
      }
      study_room_activity: { Args: { _room: string }; Returns: Json }
      study_room_voice_ice: { Args: { _room: string }; Returns: Json }
      study_royale: {
        Args: {
          _action?: string
          _choice?: number
          _id: string
          _index?: number
        }
        Returns: Json
      }
      study_timer_expiration: {
        Args: { _last_sync: string; _started_at: string }
        Returns: string
      }
      study_timer_midnight: { Args: { _started_at: string }; Returns: string }
      study_timer_receipt: {
        Args: { _timer_id: string; _user_id: string }
        Returns: Json
      }
      submit_ahmed_nadawi_admin_test_answer: {
        Args: { _answer?: string; _attempt_id: string; _question_index: number }
        Returns: Json
      }
      submit_ahmed_nadawi_contest_answer: {
        Args: { _answer?: string; _attempt_id: string; _question_index: number }
        Returns: Json
      }
      submit_literature_mcq: {
        Args: { selections: Json; set_id: string }
        Returns: Json
      }
      submit_nadawi_admin_test_answer: {
        Args: { _answer?: string; _attempt_id: string; _question_index: number }
        Returns: Json
      }
      submit_nadawi_contest_answer: {
        Args: { _answer?: string; _attempt_id: string; _question_index: number }
        Returns: Json
      }
      sync_my_study_flights: { Args: Record<PropertyKey, never>; Returns: Json }
      sync_study_flight_account_internal: {
        Args: { _uid: string }
        Returns: Json
      }
      sync_study_timer: {
        Args: {
          _elapsed_seconds: number
          _focus_periods: unknown
          _is_running: boolean
          _mission: string
          _mission_completed: boolean
          _subject: string
          _timer_id: string
        }
        Returns: Json
      }
      take_study_room_ownership: { Args: { _room: string }; Returns: undefined }
      telegram_bot_directory_page: {
        Args: { _offset?: number; _subscribed_only?: boolean }
        Returns: Json
      }
      telegram_bot_inline_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      telegram_bot_record_inline_start: {
        Args: {
          _item_id: string
          _kind: string
          _telegram_id: number
          _username: string
        }
        Returns: Json
      }
      telegram_bot_record_user: {
        Args: {
          _is_start: boolean
          _notice_choice?: boolean
          _telegram_id: number
          _username: string
        }
        Returns: Json
      }
      telegram_course_complete: {
        Args: { p_id: string; p_source: string; p_telegram: number }
        Returns: boolean
      }
      telegram_course_set_free: {
        Args: { p_curriculum: string; p_telegram: number }
        Returns: boolean
      }
      telegram_daily_quiz_claim_announcement: {
        Args: { _channel: string; _day: string }
        Returns: Json
      }
      telegram_daily_quiz_claim_close: {
        Args: { _channel: string; _day: string }
        Returns: Json
      }
      telegram_daily_quiz_claim_poll: {
        Args: { _channel: string; _day: string }
        Returns: Json
      }
      telegram_daily_quiz_labels: { Args: { _options: Json }; Returns: Json }
      telegram_daily_quiz_needs_work: {
        Args: { _day: string; _phase: string }
        Returns: boolean
      }
      telegram_daily_quiz_record_announcement: {
        Args: { _channel: string; _day: string; _message_id: number }
        Returns: boolean
      }
      telegram_daily_quiz_record_poll: {
        Args: {
          _channel: string
          _day: string
          _message_id: number
          _poll_id: string
        }
        Returns: boolean
      }
      telegram_daily_quiz_record_votes: {
        Args: { _channel: string; _day: string; _votes: Json }
        Returns: boolean
      }
      telegram_daily_quiz_valid_pack: {
        Args: { _questions: Json }
        Returns: boolean
      }
      telegram_daily_quiz_window: {
        Args: { _day: string; _end: string; _start: string }
        Returns: boolean
      }
      telegram_quiz_bind_tester: { Args: { _player: number }; Returns: boolean }
      telegram_quiz_capture_identity: {
        Args: {
          _attempt: string
          _display_name: string
          _player: number
          _username: string
        }
        Returns: boolean
      }
      telegram_quiz_shuffle: { Args: { _questions: Json }; Returns: Json }
      telegram_quiz_step: {
        Args: {
          _allow_test?: boolean
          _attempt?: string
          _choice?: number
          _mode: string
          _player: number
          _position?: number
          _slug?: string
        }
        Returns: Json
      }
      telegram_study_notices_due: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      telegram_study_step: {
        Args: {
          _action: string
          _display_name: string
          _telegram_id: number
          _update_id: number
          _value?: string
        }
        Returns: Json
      }
      telegram_third_publish: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      telegram_third_stage: {
        Args: {
          _file_id: string
          _size: number
          _source_url: string
          _title: string
          _unique_id: string
        }
        Returns: string
      }
      telegram_weekly_planner: {
        Args: {
          _action: string
          _day?: number
          _revision?: number
          _task_id?: number
          _telegram_id: number
          _text?: string
          _week?: string
        }
        Returns: Json
      }
      valid_custom_course_exams: { Args: { exams: Json }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
