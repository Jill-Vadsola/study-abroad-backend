import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Event, EventDocument } from './event.schema';
import { CreateEventDto, UpdateEventDto, RegisterEventDto } from './dto';

@Injectable()
export class EventsService {
  constructor(
    @InjectModel(Event.name) private eventModel: Model<EventDocument>,
  ) {}

  async create(createEventDto: CreateEventDto): Promise<Event> {
    const event = new this.eventModel({
      ...createEventDto,
      currentAttendees: 0,
      registeredUsers: [],
      requiresRegistration: true,
    });
    return event.save();
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    type?: string,
    search?: string,
  ): Promise<{ events: Event[]; total: number; pages: number }> {
    const query: any = { isActive: true };

    if (type) {
      query.type = type;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    const total = await this.eventModel.countDocuments(query);
    const events = await this.eventModel
      .find(query)
      .sort({ date: 1 })
      .skip(skip)
      .limit(limit)
      .exec();

    return {
      events,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async findById(id: string): Promise<Event> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid event ID');
    }

    // Increment view count atomically and fetch updated event
    const event = await this.eventModel
      .findByIdAndUpdate(
        id,
        { $inc: { viewCount: 1 } },
        { new: true },
      )
      .exec();

    if (!event) {
      throw new NotFoundException(`Event with ID ${id} not found`);
    }

    return event;
  }

  async update(id: string, updateEventDto: UpdateEventDto): Promise<Event> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid event ID');
    }

    const event = await this.eventModel
      .findByIdAndUpdate(id, updateEventDto, { new: true })
      .exec();

    if (!event) {
      throw new NotFoundException(`Event with ID ${id} not found`);
    }

    return event;
  }

  async remove(id: string): Promise<{ success: boolean; message: string }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid event ID');
    }

    const event = await this.eventModel
      .findByIdAndUpdate(id, { isActive: false }, { new: true })
      .exec();

    if (!event) {
      throw new NotFoundException(`Event with ID ${id} not found`);
    }

    return { success: true, message: 'Event deleted successfully' };
  }

  async registerForEvent(
    eventId: string,
    userId: string,
  ): Promise<{ success: boolean; message: string }> {
    if (!Types.ObjectId.isValid(eventId)) {
      throw new BadRequestException('Invalid event ID');
    }

    const event = await this.eventModel.findById(eventId).exec();
    if (!event) {
      throw new NotFoundException(`Event with ID ${eventId} not found`);
    }

    if (event.currentAttendees >= event.maxAttendees) {
      throw new BadRequestException('Event is at full capacity');
    }

    const userObjectId = new Types.ObjectId(userId);

    // Check if already registered
    if (event.registeredUsers.includes(userObjectId)) {
      throw new BadRequestException('User is already registered for this event');
    }

    // Register user
    event.registeredUsers.push(userObjectId);
    event.currentAttendees += 1;
    await event.save();

    return { success: true, message: 'Successfully registered for event' };
  }

  async unregisterFromEvent(
    eventId: string,
    userId: string,
  ): Promise<{ success: boolean; message: string }> {
    if (!Types.ObjectId.isValid(eventId)) {
      throw new BadRequestException('Invalid event ID');
    }

    const event = await this.eventModel.findById(eventId).exec();
    if (!event) {
      throw new NotFoundException(`Event with ID ${eventId} not found`);
    }

    const userObjectId = new Types.ObjectId(userId);

    // Check if registered
    const isRegistered = event.registeredUsers.some((id) =>
      id.equals(userObjectId),
    );
    if (!isRegistered) {
      throw new BadRequestException('User is not registered for this event');
    }

    // Unregister user
    event.registeredUsers = event.registeredUsers.filter(
      (id) => !id.equals(userObjectId),
    );
    event.currentAttendees = Math.max(0, event.currentAttendees - 1);
    await event.save();

    return { success: true, message: 'Successfully unregistered from event' };
  }

  async getUserRegistrations(userId: string): Promise<Event[]> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const userObjectId = new Types.ObjectId(userId);
    const events = await this.eventModel
      .find({ registeredUsers: userObjectId, isActive: true })
      .sort({ date: 1 })
      .exec();

    return events;
  }

  async getUpcomingEvents(limit: number = 5): Promise<Event[]> {
    const now = new Date();
    const events = await this.eventModel
      .find({
        date: { $gte: now },
        isActive: true,
      })
      .sort({ date: 1 })
      .limit(limit)
      .exec();

    return events;
  }

  async getEventsByType(type: string, limit: number = 10): Promise<Event[]> {
    const events = await this.eventModel
      .find({
        type: type,
        isActive: true,
      })
      .sort({ date: 1 })
      .limit(limit)
      .exec();

    return events;
  }
}
