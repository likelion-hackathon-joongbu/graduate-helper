export type ProfileRow = {
  id: string;
  department: string;
  admission_year: number;
  interests: string[];
  created_at: string;
  updated_at: string;
};

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: {
          id: string;
          department: string;
          admission_year: number;
          interests?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          department?: string;
          admission_year?: number;
          interests?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      graduation_snapshots: {
        Row: {
          user_id: string;
          snapshot: Json;
          personal_requirements: Json;
          revision: number;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          snapshot: Json;
          personal_requirements?: Json;
          revision?: number;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          snapshot?: Json;
          personal_requirements?: Json;
          revision?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      course_snapshots: {
        Row: {
          user_id: string;
          courses: Json[];
          revision: number;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          courses?: Json[];
          revision?: number;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          courses?: Json[];
          revision?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
