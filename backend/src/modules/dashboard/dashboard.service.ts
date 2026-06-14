import { Injectable } from '@nestjs/common';
import { ListingStatus, ServiceClientStatus } from '@prisma/client';
import { PrismaService } from '@common/prisma/prisma.service';

const DAY_MS = 86_400_000;

export interface DashboardSummary {
  kpi: {
    listingsTotal: number;
    listingsToday: number;
    ridesTotal: number;
    ridesToday: number;
    leadsTotal: number;
    leadsJoined: number;
    smsSent: number;
    smsToday: number;
    serviceClients: number;
    serviceExpiring: number;
    adSent: number;
  };
  topRoutes: { route: string; count: number }[];
  daily: { date: string; rides: number; listings: number }[];
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(): Promise<DashboardSummary> {
    const startToday = this.startOfDay(new Date());
    const soon = new Date(Date.now() + 7 * DAY_MS);

    const [
      listingsTotal,
      listingsToday,
      ridesTotal,
      ridesToday,
      leadsTotal,
      leadsJoined,
      smsSent,
      smsToday,
      serviceClients,
      serviceExpiring,
      adSent,
      topRoutesRaw,
    ] = await Promise.all([
      this.prisma.listing.count({ where: { deletedAt: null } }),
      this.prisma.listing.count({ where: { deletedAt: null, createdAt: { gte: startToday } } }),
      this.prisma.ridePost.count(),
      this.prisma.ridePost.count({ where: { createdAt: { gte: startToday } } }),
      this.prisma.lead.count(),
      this.prisma.lead.count({ where: { OR: [{ joinedBot: true }, { joinedGroup: true }] } }),
      this.prisma.smsLog.count({ where: { status: { in: ['SENT', 'DELIVERED'] } } }),
      this.prisma.smsLog.count({ where: { createdAt: { gte: startToday } } }),
      this.prisma.serviceClient.count({ where: { status: { not: ServiceClientStatus.CANCELLED } } }),
      this.prisma.serviceClient.count({
        where: { endDate: { lte: soon, gte: new Date() }, status: { not: ServiceClientStatus.CANCELLED } },
      }),
      this.prisma.lead.count({ where: { adSmsCount: { gt: 0 } } }),
      this.prisma.ridePost.groupBy({
        by: ['fromCity', 'toCity'],
        _count: { _all: true },
        where: { fromCity: { not: null }, toCity: { not: null } },
        orderBy: { _count: { id: 'desc' } },
        take: 8,
      }),
    ]);

    return {
      kpi: {
        listingsTotal,
        listingsToday,
        ridesTotal,
        ridesToday,
        leadsTotal,
        leadsJoined,
        smsSent,
        smsToday,
        serviceClients,
        serviceExpiring,
        adSent,
      },
      topRoutes: topRoutesRaw.map((r) => ({
        route: `${r.fromCity} → ${r.toCity}`,
        count: r._count._all,
      })),
      daily: await this.dailySeries(7),
    };
  }

  /** Oxirgi N kun bo'yicha kunlik taksi + e'lon soni. */
  private async dailySeries(days: number): Promise<{ date: string; rides: number; listings: number }[]> {
    const result: { date: string; rides: number; listings: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const dayStart = this.startOfDay(new Date(Date.now() - i * DAY_MS));
      const dayEnd = new Date(dayStart.getTime() + DAY_MS);
      const [rides, listings] = await Promise.all([
        this.prisma.ridePost.count({ where: { createdAt: { gte: dayStart, lt: dayEnd } } }),
        this.prisma.listing.count({ where: { deletedAt: null, createdAt: { gte: dayStart, lt: dayEnd } } }),
      ]);
      result.push({ date: dayStart.toISOString().slice(5, 10), rides, listings });
    }
    return result;
  }

  private startOfDay(d: Date): Date {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  }
}
