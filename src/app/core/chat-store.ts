import {Injectable, signal} from '@angular/core';
import {BookingChatMessage, SupportTicket} from './models';

@Injectable({providedIn: 'root'})
export class ChatStore {
  readonly chatMessages = signal<Record<string, BookingChatMessage[]>>({});
  readonly tickets = signal<SupportTicket[]>([]);

  getChatMessages(bookingId: string): BookingChatMessage[] {
    return this.chatMessages()[bookingId] ?? [];
  }

  sendChatMessage(_bookingId: string, _text: string): void {
    void _bookingId;
    void _text;
    // Booking messaging endpoints are not yet enabled in the backend API; do not simulate chat replies.
  }

  submitSupportTicket(_subject: string, _description: string, _bookingReference?: string): void {
    void _subject;
    void _description;
    void _bookingReference;
    // Customer support ticket endpoints are not yet enabled in the backend API; never fabricate local tickets.
  }

  reset(): void {
    this.chatMessages.set({});
    this.tickets.set([]);
  }
}
